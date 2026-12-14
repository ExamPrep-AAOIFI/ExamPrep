import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { cache } from "react";

import { getStandards } from "@/lib/content/load";
import { inPathwayOrder } from "@/lib/content/pathway";
import { createAdminClient } from "@/lib/supabase/admin";

/*
 * Which standards a student may study, in pathway order (content/pathway.yaml:
 * themed modules, foundations first). The first published standard is
 * always open; each later one opens once the standard before it is
 * Completed (its standard test passed, public.standard_completions). A
 * standard the student has already started stays open, so nobody loses
 * access to lessons they were taking. Locked standards can still be read
 * in Preview; their quizzes are closed.
 *
 * Never re-lock: every standard a student has seen open is remembered in
 * public.standard_unlocks (`rememberOpen`), so publishing a new standard
 * earlier in the pathway never closes one that was already open.
 */

export type Completion = { bestScore: number; completedAt: string };

export type StandardAccess = {
  completions: Map<string, Completion>;
  started: Set<string>;
  /** Standards seen open before (public.standard_unlocks). */
  unlocked?: Set<string>;
  /** False when completions could not be read (migration not run): nothing is gated then. */
  gated: boolean;
};

export const NO_ACCESS_DATA: StandardAccess = { completions: new Map(), started: new Set(), gated: false };

/** Pure: is `slug` open, given the published order, completions and started standards? */
export function isStandardOpen(
  slug: string,
  order: string[],
  access: Pick<StandardAccess, "completions" | "started" | "gated" | "unlocked">,
): boolean {
  if (!access.gated) return true;
  const index = order.indexOf(slug);
  if (index <= 0) return true;
  if (access.started.has(slug) || access.unlocked?.has(slug)) return true;
  return access.completions.has(order[index - 1]);
}

/** The standard before `slug` in the published order, if any. */
export function previousStandard(slug: string) {
  const list = inPathwayOrder(getStandards());
  const index = list.findIndex((s) => s.slug === slug);
  return index > 0 ? list[index - 1] : undefined;
}

/** One read of the user's completions and started standards (any client scoped to the user). */
export async function readStandardAccess(db: SupabaseClient, userId: string): Promise<StandardAccess> {
  const [completions, progress, unlocks] = await Promise.all([
    db.from("standard_completions").select("standard, best_score, completed_at").eq("user_id", userId),
    db.from("lesson_progress").select("standard").eq("user_id", userId),
    db.from("standard_unlocks").select("standard").eq("user_id", userId),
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
    // Missing table (migration not run): nothing remembered yet.
    unlocked: new Set(unlocks.error ? [] : (unlocks.data ?? []).map((r) => r.standard as string)),
    gated: true,
  };
}

/** Request-cached version for pages (keyed by user id; pass the user's own client). */
export const getStandardAccess = cache(
  async (userId: string, db: SupabaseClient): Promise<StandardAccess> => readStandardAccess(db, userId),
);

export function standardOrder(): string[] {
  return inPathwayOrder(getStandards()).map((s) => s.slug);
}

export async function standardOpenFor(db: SupabaseClient, userId: string, slug: string): Promise<boolean> {
  const access = await readStandardAccess(db, userId);
  return isStandardOpen(slug, standardOrder(), access);
}

/**
 * Remembers the standards a student now sees open (never re-lock). Writes
 * only the new ones, with the admin client; never throws. Call it with
 * `after()` from pages that work out the open standards.
 */
export async function rememberOpen(userId: string, open: string[], access: StandardAccess): Promise<void> {
  if (!access.gated || !access.unlocked) return;
  const fresh = open.filter((slug) => !access.unlocked!.has(slug));
  if (fresh.length === 0) return;
  const db = createAdminClient();
  if (!db) return;
  const { error } = await db
    .from("standard_unlocks")
    .upsert(fresh.map((standard) => ({ user_id: userId, standard })), { onConflict: "user_id,standard", ignoreDuplicates: true });
  if (error) console.error("[learning] remember open failed", { code: error.code, message: error.message });
}
