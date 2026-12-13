import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { cache } from "react";

import { getStandards } from "@/lib/content/load";

/*
 * Which standards a student may study. The first published standard is
 * always open; each later one opens once the standard before it is
 * Completed (its standard test passed, public.standard_completions). A
 * standard the student has already started stays open, so nobody loses
 * access to lessons they were taking. Locked standards can still be read
 * in Preview; their quizzes are closed.
 */

export type Completion = { bestScore: number; completedAt: string };

export type StandardAccess = {
  completions: Map<string, Completion>;
  started: Set<string>;
  /** False when completions could not be read (migration not run): nothing is gated then. */
  gated: boolean;
};

export const NO_ACCESS_DATA: StandardAccess = { completions: new Map(), started: new Set(), gated: false };

/** Pure: is `slug` open, given the published order, completions and started standards? */
export function isStandardOpen(
  slug: string,
  order: string[],
  access: Pick<StandardAccess, "completions" | "started" | "gated">,
): boolean {
  if (!access.gated) return true;
  const index = order.indexOf(slug);
  if (index <= 0) return true;
  if (access.started.has(slug)) return true;
  return access.completions.has(order[index - 1]);
}

/** The standard before `slug` in the published order, if any. */
export function previousStandard(slug: string) {
  const list = getStandards();
  const index = list.findIndex((s) => s.slug === slug);
  return index > 0 ? list[index - 1] : undefined;
}

/** One read of the user's completions and started standards (any client scoped to the user). */
export async function readStandardAccess(db: SupabaseClient, userId: string): Promise<StandardAccess> {
  const [completions, progress] = await Promise.all([
    db.from("standard_completions").select("standard, best_score, completed_at").eq("user_id", userId),
    db.from("lesson_progress").select("standard").eq("user_id", userId),
  ]);
  if (completions.error) {
    console.error("[learning] completions unavailable", { code: completions.error.code });
    return NO_ACCESS_DATA;
  }
  return {
    completions: new Map(
      (completions.data ?? []).map((r) => [
        r.standard as string,
        { bestScore: Number(r.best_score), completedAt: r.completed_at as string },
      ]),
    ),
    started: new Set((progress.data ?? []).map((r) => r.standard as string)),
    gated: true,
  };
}

/** Request-cached version for pages (keyed by user id; pass the user's own client). */
export const getStandardAccess = cache(
  async (userId: string, db: SupabaseClient): Promise<StandardAccess> => readStandardAccess(db, userId),
);

export function standardOrder(): string[] {
  return getStandards().map((s) => s.slug);
}

export async function standardOpenFor(db: SupabaseClient, userId: string, slug: string): Promise<boolean> {
  const access = await readStandardAccess(db, userId);
  return isStandardOpen(slug, standardOrder(), access);
}
