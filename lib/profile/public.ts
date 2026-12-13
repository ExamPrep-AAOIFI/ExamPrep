import "server-only";

import { summariseStreaks, todayIn, type ActivityDay } from "@/lib/profile/dates";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/*
 * A student's public profile, as the signed-in viewer (or a signed-out
 * visitor) may see it. Privacy (blocks, "Who can see my profile") is
 * applied by public_profile() in the database first; only when it says the
 * profile is visible does the server read that student's streak.
 */

export type Relation = "self" | "friends" | "request_sent" | "request_received" | "none";

export type PublicProfile =
  | { visible: false; blockedByMe: boolean; relation: Relation }
  | {
      visible: true;
      relation: Relation;
      name: string;
      username: string;
      avatarUrl: string | null;
      country: string | null;
      lessonsPassed: number;
      streak: number | null;
      badges: { id: string; earnedAt: string }[];
      certificate: { id: string; completedOn: string } | null;
    };

type Raw = {
  visible: boolean;
  blocked_by_me?: boolean;
  relation?: Relation;
  display_name?: string | null;
  username?: string;
  avatar_url?: string | null;
  country?: string | null;
  lessons_passed?: number;
  badges?: { badge: string; earned_at: string }[];
  certificate?: { id: string; completed_on: string } | null;
};

/** Null when there is no such (active) username. */
export async function getPublicProfile(username: string): Promise<PublicProfile | null> {
  const db = await createClient();
  const { data, error } = await db.rpc("public_profile", { p_username: username });
  if (error) throw new Error(`Could not read the profile: ${error.message}`);
  const raw = data as Raw | null;
  if (!raw) return null;
  if (!raw.visible) {
    return { visible: false, blockedByMe: raw.blocked_by_me === true, relation: raw.relation ?? "none" };
  }

  // Visible: the current streak, read with the admin client for that one student.
  let streak: number | null = null;
  const admin = createAdminClient();
  if (admin && raw.username) {
    const { data: target } = await admin
      .from("profiles")
      .select("id, time_zone")
      .eq("username", raw.username)
      .maybeSingle();
    if (target) {
      const { data: days } = await admin
        .from("daily_activity")
        .select("day, minutes, goal_minutes")
        .eq("user_id", target.id)
        .order("day", { ascending: false })
        .limit(5000);
      streak = summariseStreaks((days ?? []) as ActivityDay[], todayIn(target.time_zone)).current;
    }
  }

  return {
    visible: true,
    relation: raw.relation ?? "none",
    name: raw.display_name?.trim() || `@${raw.username}`,
    username: raw.username ?? username,
    avatarUrl: raw.avatar_url ?? null,
    country: raw.country ?? null,
    lessonsPassed: Number(raw.lessons_passed ?? 0),
    streak,
    badges: (raw.badges ?? []).map((b) => ({ id: b.badge, earnedAt: b.earned_at })),
    certificate: raw.certificate ? { id: raw.certificate.id, completedOn: raw.certificate.completed_on } : null,
  };
}
