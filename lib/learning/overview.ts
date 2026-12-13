import "server-only";

import { cache } from "react";

import type { CurrentUser } from "@/lib/auth/profile";
import { getLessons, getStandards } from "@/lib/content/load";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

import { computeStatuses, nextLesson, type LessonProgress, type ProgressRow } from "./progress";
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
};

/** A standard's status from its lessons. Pure. */
export function standardStatus(lessons: LessonProgress[], rows: ProgressRow[]): StandardStatus {
  if (lessons.length > 0 && lessons.every((l) => l.status === "passed")) return "completed";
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
  return getStandards().map((s) => {
    const total = getLessons(s.slug).length;
    const mine = rows.filter((r) => r.standard === s.slug && r.lesson <= total);
    const lessons = computeStatuses(total, mine);
    return {
      slug: s.slug,
      label: s.label,
      title: s.title,
      total,
      passed: lessons.filter((l) => l.status === "passed").length,
      status: standardStatus(lessons, mine),
      lessons,
      next: nextLesson(lessons),
    };
  });
});
