import "server-only";

import { cache } from "react";

import { getCurrentUser, type CurrentUser } from "@/lib/auth/profile";
import { getLessons } from "@/lib/content/load";
import { getStandardAccess, isStandardOpen, standardOrder, type Completion } from "./standard-access";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

import type { LessonStatus } from "./types";

/*
 * Each student's place on a standard's learning path. Lesson 1 starts
 * Ready; passing a lesson's quiz makes the next one Ready. Only "in
 * progress" and "passed" are stored (public.lesson_progress); Locked and
 * Ready are worked out here.
 */

export type ProgressRow = {
  lesson: number;
  status: "in_progress" | "passed";
  best_score: number | string | null;
};

export type LessonProgress = {
  position: number;
  status: LessonStatus;
  /** Best quiz score so far (0–1), if any. */
  bestScore: number | null;
};

export type PathProgress = {
  user: CurrentUser | null;
  lessons: LessonProgress[];
  passed: number;
  /** False when progress could not be read (e.g. the migration hasn't run). */
  available: boolean;
  /** False while the previous standard's test isn't passed (lessons Locked, Preview only). */
  open: boolean;
  /** Set once this standard's test is passed. */
  completion: Completion | null;
  /**
   * On the CPSS exam pathway (goal "cpss"): lessons unlock in order and have
   * quizzes. Everyone else reads every lesson freely, with no quizzes.
   */
  pathway: boolean;
};

/**
 * Statuses for `total` lessons from the stored rows. Pure. When the
 * standard isn't open yet (`open` false), every lesson not already passed
 * is Locked.
 */
export function computeStatuses(total: number, rows: ProgressRow[], open = true): LessonProgress[] {
  const byLesson = new Map(rows.map((r) => [r.lesson, r]));
  const result: LessonProgress[] = [];
  for (let position = 1; position <= total; position++) {
    const row = byLesson.get(position);
    const unlocked = open && (position === 1 || byLesson.get(position - 1)?.status === "passed");
    const status: LessonStatus =
      row?.status === "passed"
        ? "passed"
        : !unlocked
          ? "locked"
          : row?.status === "in_progress"
            ? "in_progress"
            : "ready";
    result.push({
      position,
      status,
      bestScore: row?.best_score == null ? null : Number(row.best_score),
    });
  }
  return result;
}

/**
 * The signed-in student's progress through a standard (signed-out
 * visitors get Lesson 1 Ready and the rest Locked). Reads cookies: call it
 * from a component inside <Suspense>. Reads through row-level security
 * with the user's own session. Cached for the length of one request.
 */
export const getPathProgress = cache(async (slug: string): Promise<PathProgress> => {
  const total = getLessons(slug).length;
  const user = await getCurrentUser();
  let rows: ProgressRow[] = [];
  let available = Boolean(getSupabaseEnv());
  let open = true;
  let completion: Completion | null = null;

  if (user) {
    const supabase = await createClient();
    const access = await getStandardAccess(user.id, supabase);
    open = isStandardOpen(slug, standardOrder(), access);
    completion = access.completions.get(slug) ?? null;
    const { data, error } = await supabase
      .from("lesson_progress")
      .select("lesson, status, best_score")
      .eq("user_id", user.id)
      .eq("standard", slug);
    if (error) available = false;
    else rows = (data ?? []) as ProgressRow[];
  }

  const pathway = isOnPathway(user);
  // Off the pathway nothing is locked: every lesson is open to read.
  const lessons = pathway
    ? computeStatuses(total, rows, open)
    : computeStatuses(total, rows, true).map((l) => (l.status === "locked" ? { ...l, status: "ready" as const } : l));
  return {
    user,
    lessons,
    passed: lessons.filter((l) => l.status === "passed").length,
    available,
    open: pathway ? open : true,
    completion,
    pathway,
  };
});

/** The lesson to study next: the first one that is not passed and not locked. */
export function nextLesson(lessons: LessonProgress[]): LessonProgress | undefined {
  return lessons.find((l) => l.status === "ready" || l.status === "in_progress");
}

/** Quizzes, locking and the learning path belong to the CPSS exam pathway (goal "cpss"). */
export function isOnPathway(user: { goal?: string | null } | null): boolean {
  return user?.goal === "cpss";
}
