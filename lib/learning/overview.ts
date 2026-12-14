import "server-only";

import { after } from "next/server";
import { cache } from "react";

import type { CurrentUser } from "@/lib/auth/profile";
import { getLessons, getStandards } from "@/lib/content/load";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

import { computeStatuses, isOnPathway, nextLesson, type LessonProgress, type ProgressRow } from "./progress";
import { getStandardAccess, isStandardOpen, rememberOpen, standardOrder } from "./standard-access";
import type { StandardStatus } from "./types";

/*
 * One student's place across every available standard, from one read of
 * lesson_progress (their own rows, through RLS). Used by Learn (each
 * standard's status) and Home (Continue learning, overall progress).
 */

export type StandardOverview = {
  slug: string;
  label: string;
  title: string;
  total: number;
  passed: number;
  status: StandardStatus;
  lessons: LessonProgress[];
  next: LessonProgress | undefined;
  /** False until the previous standard's test is passed. */
  open: boolean;
  /** Every lesson passed, standard test not passed yet. */
  testReady: boolean;
};

/**
 * A standard's status. Pure. Completed once its standard test is passed
 * (`completed`); before that, In progress as soon as anything is stored.
 * Without the completions table (`gated` false) all lessons passed counts.
 */
export function standardStatus(
  lessons: LessonProgress[],
  rows: ProgressRow[],
  completed: boolean,
  gated = true,
): StandardStatus {
  if (completed) return "completed";
  if (!gated && lessons.length > 0 && lessons.every((l) => l.status === "passed")) return "completed";
  return rows.length > 0 ? "in_progress" : "not_started";
}

/** Null when signed out or progress can't be read. Call inside <Suspense>. */
export const getLearningOverview = cache(async (user: CurrentUser | null): Promise<StandardOverview[] | null> => {
  if (!user || !getSupabaseEnv()) return null;
  const db = await createClient();
  const { data, error } = await db
    .from("lesson_progress")
    .select("standard, lesson, status, best_score")
    .eq("user_id", user.id);
  if (error) {
    console.error("[learning] overview failed", { code: error.code, message: error.message });
    return null;
  }
  const rows = (data ?? []) as (ProgressRow & { standard: string })[];
  const access = await getStandardAccess(user.id, db);
  const order = standardOrder();
  // Never re-lock: remember what is open now, after the response.
  const pathway = isOnPathway(user);
  const openNow = order.filter((slug) => isStandardOpen(slug, order, access));
  if (pathway) after(() => rememberOpen(user.id, openNow, access));
  return getStandards().map((s) => {
    const total = getLessons(s.slug).length;
    const mine = rows.filter((r) => r.standard === s.slug && r.lesson <= total);
    // Off the CPSS pathway every lesson is open to read (no locking, no quizzes).
    const open = pathway ? isStandardOpen(s.slug, order, access) : true;
    const lessons = pathway
      ? computeStatuses(total, mine, open)
      : computeStatuses(total, mine, true).map((l) => (l.status === "locked" ? { ...l, status: "ready" as const } : l));
    const completed = access.completions.has(s.slug);
    const allPassed = total > 0 && lessons.every((l) => l.status === "passed");
    return {
      slug: s.slug,
      label: s.label,
      title: s.title,
      total,
      passed: lessons.filter((l) => l.status === "passed").length,
      status: standardStatus(lessons, mine, completed, access.gated),
      lessons,
      next: nextLesson(lessons),
      open,
      testReady: pathway && access.gated && allPassed && !completed,
    };
  });
});
