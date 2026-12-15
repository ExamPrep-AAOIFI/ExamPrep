import "server-only";

import type { CurrentUser } from "@/lib/auth/profile";
import { getLessons, getStandard } from "@/lib/content/load";
import { routes } from "@/lib/content/routes";
import { isFeedbackStatus, type FeedbackStatus } from "@/lib/help/feedback";
import { REPORT_STATUSES, type ReportStatus } from "@/lib/reports";
import { safeNextPath } from "@/lib/safe-path";
import { createClient } from "@/lib/supabase/server";

import { summariseStreaks, todayIn, type ActivityDay, type StreakSummary } from "./dates";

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

export type MyReport = {
  id: string;
  where: string;
  /** The card heading, term or key point, when there is one. */
  detail: string | null;
  href: string;
  type: string;
  message: string;
  status: ReportStatus;
  adminNote: string | null;
  createdAt: string;
};

export type MyMessage = {
  id: string;
  topic: string;
  subject: string;
  message: string;
  status: FeedbackStatus;
  reply: string | null;
  repliedAt: string | null;
  hasScreenshot: boolean;
  createdAt: string;
};

export type WhatsNewItem = {
  id: string;
  title: string;
  message: string;
  link: string | null;
  startsAt: string;
  live: boolean;
};

/** What the main Profile page shows: stats, streak and the counts on each row. */
export type ProfileSummary = {
  today: string;
  streak: StreakSummary;
  stats: QuickStats;
  counts: {
    bookmarks: number;
    notes: number;
    reports: number;
    /** Null when the messages table doesn't exist yet. */
    messages: number | null;
    /** Messages with a reply. */
    replies: number;
    /** Standards whose test is passed. */
    completed: number;
    badges: number;
    friends: number;
    /** Friend requests waiting for this student's answer. */
    friendRequests: number;
  };
  /** The student's certificate, if issued. */
  certificate: { id: string; revoked: boolean } | null;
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

/** Only the count of a query (no rows), or 0 on an error. */
function countOf(result: { count: number | null; error: unknown }): number {
  return result.error ? 0 : (result.count ?? 0);
}

export async function getProfileSummary(user: CurrentUser): Promise<ProfileSummary> {
  const supabase = await createClient();
  const today = todayIn(user.timeZone);
  const head = { count: "exact" as const, head: true };

  const [progress, attempts, activity, bookmarks, notes, reports, messages, replies, completed, certificate, badges, friends, friendRequests] = await Promise.all([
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
      .order("day", { ascending: false })
      .limit(5000),
    supabase.from("lesson_bookmarks").select("card_key", head).eq("user_id", user.id),
    supabase.from("lesson_notes").select("card_key", head).eq("user_id", user.id),
    // Errors (e.g. a migration not run yet) just give 0.
    supabase.from("reports").select("id", head).eq("user_id", user.id),
    supabase.from("feedback_messages").select("id", head).eq("user_id", user.id),
    supabase.from("feedback_messages").select("id", head).eq("user_id", user.id).not("reply", "is", null),
    supabase.from("standard_completions").select("standard", head).eq("user_id", user.id),
    supabase.from("certificates").select("id, revoked_at").eq("user_id", user.id).maybeSingle(),
    supabase.from("user_badges").select("badge", head).eq("user_id", user.id),
    supabase
      .from("friendships")
      .select("id", head)
      .eq("status", "accepted")
      .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`),
    supabase.from("friendships").select("id", head).eq("status", "pending").eq("addressee_id", user.id),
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
    counts: {
      bookmarks: countOf(bookmarks),
      notes: countOf(notes),
      reports: countOf(reports),
      messages: messages.error ? null : (messages.count ?? 0),
      replies: countOf(replies),
      completed: countOf(completed),
      badges: countOf(badges),
      friends: countOf(friends),
      friendRequests: countOf(friendRequests),
    },
    certificate: certificate.data
      ? { id: certificate.data.id as string, revoked: certificate.data.revoked_at != null }
      : null,
  };
}

/** Today's minutes and the streak (Profile → Daily goal). */
export async function getStreak(user: CurrentUser): Promise<{ today: string; streak: StreakSummary }> {
  const supabase = await createClient();
  const today = todayIn(user.timeZone);
  const { data } = await supabase
    .from("daily_activity")
    .select("day, minutes, goal_minutes")
    .eq("user_id", user.id)
    .order("day", { ascending: false })
    .limit(5000);
  return { today, streak: summariseStreaks((data ?? []) as ActivityDay[], today) };
}

export async function getMarks(user: CurrentUser): Promise<{ bookmarks: CardMark[]; notes: CardMark[] }> {
  const supabase = await createClient();
  const [bookmarks, notes] = await Promise.all([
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
  return {
    bookmarks: (bookmarks.data ?? []).map((r) => markOf(r, String(r.created_at))),
    notes: (notes.data ?? []).map((r) => markOf(r, String(r.updated_at))),
  };
}

export async function getMyReports(user: CurrentUser): Promise<MyReport[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("reports")
    .select(
      "id, standard, card_title, term_id, key_point, question_id, location_label, page_path, type, message, status, admin_note, created_at",
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(50);
  return (data ?? []).map((r) => ({
    id: String(r.id),
    where: String(r.location_label),
    detail:
      (r.card_title as string | null) ??
      (r.key_point as string | null) ??
      (r.question_id ? "Quiz question" : null),
    href: safeNextPath(r.page_path, "/profile/reports"),
    type: String(r.type),
    message: String(r.message),
    status: (REPORT_STATUSES as readonly string[]).includes(String(r.status))
      ? (r.status as ReportStatus)
      : "new",
    adminNote: (r.admin_note as string | null) || null,
    createdAt: String(r.created_at),
  }));
}

/** The user's Contact us messages, newest first; null if the table is missing. */
export async function getMyMessages(user: CurrentUser): Promise<MyMessage[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("feedback_messages")
    .select("id, topic, subject, message, status, reply, replied_at, screenshot_path, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) return null;
  return (data ?? []).map((r) => ({
    id: String(r.id),
    topic: String(r.topic),
    subject: String(r.subject),
    message: String(r.message),
    status: isFeedbackStatus(r.status) ? r.status : "new",
    reply: (r.reply as string | null) || null,
    repliedAt: (r.replied_at as string | null) ?? null,
    hasScreenshot: Boolean(r.screenshot_path),
    createdAt: String(r.created_at),
  }));
}

/** Live and past announcements for this user (What's new); null if unavailable. */
export async function getWhatsNew(): Promise<WhatsNewItem[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_announcements", { p_limit: 30 });
  if (error) return null;
  return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    title: String(r.title),
    message: String(r.message),
    link: (r.link as string | null) ?? null,
    startsAt: String(r.starts_at),
    live: Boolean(r.live),
  }));
}
