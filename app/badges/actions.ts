"use server";

import { revalidatePath } from "next/cache";

import { getCurrentUser } from "@/lib/auth/profile";
import { checkBadges } from "@/lib/badges/check";
import { profileRoutes } from "@/lib/profile/routes";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type NewBadge = { id: string; earnedAt: string };

/**
 * Checks the badge rules for the signed-in student (on the server), then
 * returns the badges they haven't been shown yet and marks them seen.
 * Called by the badge toast between pages, never during a quiz.
 */
export async function checkMyBadges(): Promise<NewBadge[]> {
  const user = await getCurrentUser();
  if (!user) return [];
  const admin = createAdminClient();
  if (!admin) return [];
  try {
    const earned = await checkBadges(admin, user.id, user.timeZone);
    const db = await createClient();
    const { data } = await db
      .from("user_badges")
      .update({ seen_at: new Date().toISOString() })
      .eq("user_id", user.id)
      .is("seen_at", null)
      .select("badge, earned_at");
    if (earned.length > 0) {
      revalidatePath(profileRoutes.home);
      revalidatePath(profileRoutes.badges);
    }
    return (data ?? [])
      .map((r) => ({ id: r.badge as string, earnedAt: r.earned_at as string }))
      .sort((a, b) => a.earnedAt.localeCompare(b.earnedAt));
  } catch (error) {
    console.error("[badges] check failed", error);
    return [];
  }
}
