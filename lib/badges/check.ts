import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { summariseStreaks, todayIn, type ActivityDay } from "@/lib/profile/dates";

import { BADGES, type BadgeFact } from "./settings";

/*
 * Checks the badge rules for one student and saves any newly earned badge.
 * Runs on the server with the admin client, for a user id already checked
 * with getCurrentUser(). Facts come from badge_facts() (one call) and the
 * streak from daily_activity (the same streak rules as everywhere else).
 */

export async function badgeFacts(db: SupabaseClient, userId: string, timeZone: string | null) {
  const [facts, activity] = await Promise.all([
    db.rpc("badge_facts", { p_user: userId }),
    db
      .from("daily_activity")
      .select("day, minutes, goal_minutes")
      .eq("user_id", userId)
      .order("day", { ascending: false })
      .limit(5000),
  ]);
  if (facts.error) throw new Error(`Could not read badge facts: ${facts.error.message}`);
  const raw = (facts.data ?? {}) as Record<string, number>;
  const streak = summariseStreaks((activity.data ?? []) as ActivityDay[], todayIn(timeZone));
  const result = {} as Record<BadgeFact, number>;
  for (const b of BADGES) result[b.fact] = Number(raw[b.fact] ?? 0);
  result.best_streak = Math.max(streak.best, streak.current);
  return result;
}

/** Saves newly earned badges; returns their ids. */
export async function checkBadges(db: SupabaseClient, userId: string, timeZone: string | null): Promise<string[]> {
  const [facts, owned] = await Promise.all([
    badgeFacts(db, userId, timeZone),
    db.from("user_badges").select("badge").eq("user_id", userId),
  ]);
  if (owned.error) throw new Error(`Could not read badges: ${owned.error.message}`);
  const have = new Set((owned.data ?? []).map((r) => r.badge as string));
  const earned = BADGES.filter((b) => !have.has(b.id) && facts[b.fact] >= b.min).map((b) => b.id);
  if (earned.length === 0) return [];
  const { error } = await db
    .from("user_badges")
    .upsert(earned.map((badge) => ({ user_id: userId, badge })), { onConflict: "user_id,badge", ignoreDuplicates: true });
  if (error) throw new Error(`Could not save badges: ${error.message}`);
  return earned;
}

export type EarnedBadge = { id: string; earnedAt: string };

/** The student's badges (any client scoped to them). */
export async function myBadges(db: SupabaseClient, userId: string): Promise<EarnedBadge[]> {
  const { data, error } = await db
    .from("user_badges")
    .select("badge, earned_at")
    .eq("user_id", userId)
    .order("earned_at");
  if (error) return [];
  return (data ?? []).map((r) => ({ id: r.badge as string, earnedAt: r.earned_at as string }));
}
