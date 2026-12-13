import "server-only";

import type { CurrentUser } from "@/lib/auth/profile";
import { getLessons, getStandard } from "@/lib/content/load";
import { routes } from "@/lib/content/routes";
import { createClient } from "@/lib/supabase/server";

import { addDays, summariseStreaks, todayIn, type ActivityDay, type StreakSummary } from "./dates";

/*
 * Everything the Profile screen shows about the student's own activity.
 * Read with the user's session, so row-level security applies. Each part
 * tolerates a missing table (for example, a migration not run yet).
 */

export type QuickStats = {
  lessonsPassed: number;
  quizzesTaken: number;
  /** 0–1, or null before the first quiz. */
  averageScore: number | null;
};

export type CardMark = {
  href: string;
  /** "SS 1 · Lesson 2" */
  where: string;
  cardTitle: string;
  /** Notes only. */
  body?: string;
  at: string;
};

export type ProfileData = {
  today: string;
  streak: StreakSummary;
  stats: QuickStats;
  bookmarks: CardMark[];
  notes: CardMark[];
};

function markOf(row: Record<string, unknown>, at: string): CardMark {
  const standard = String(row.standard);
  const lesson = Number(row.lesson);
  const label = getStandard(standard)?.label ?? standard.toUpperCase();
  const lessonTitle = getLessons(standard)[lesson - 1]?.title;
  return {
    href: `${routes.lesson(standard, lesson)}#${encodeURIComponent(String(row.card_key))}`,
    where: `${label} · Lesson ${lesson}${lessonTitle ? `: ${lessonTitle}` : ""}`,
    cardTitle: String(row.card_title || "Card"),
    body: typeof row.body === "string" ? row.body : undefined,
    at,
  };
}

export async function getProfileData(user: CurrentUser): Promise<ProfileData> {
  const supabase = await createClient();
  const today = todayIn(user.timeZone);

  const [progress, attempts, activity, bookmarks, notes] = await Promise.all([
    supabase.from("lesson_progress").select("status").eq("user_id", user.id),
    supabase
      .from("quiz_attempts")
      .select("score")
      .eq("user_id", user.id)
      .not("submitted_at", "is", null),
    supabase
      .from("daily_activity")
      .select("day, minutes, goal_minutes")
      .eq("user_id", user.id)
      .gte("day", addDays(today, -400))
      .order("day", { ascending: false }),
    supabase
      .from("lesson_bookmarks")
      .select("standard, lesson, card_key, card_title, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("lesson_notes")
      .select("standard, lesson, card_key, card_title, body, updated_at")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false })
      .limit(100),
  ]);

  const scores = (attempts.data ?? []).map((a) => Number(a.score)).filter((n) => !Number.isNaN(n));
  return {
    today,
    streak: summariseStreaks((activity.data ?? []) as ActivityDay[], today),
    stats: {
      lessonsPassed: (progress.data ?? []).filter((p) => p.status === "passed").length,
      quizzesTaken: scores.length,
      averageScore: scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null,
    },
    bookmarks: (bookmarks.data ?? []).map((r) => markOf(r, String(r.created_at))),
    notes: (notes.data ?? []).map((r) => markOf(r, String(r.updated_at))),
  };
}
