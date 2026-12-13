import "server-only";

import { revalidatePath } from "next/cache";

import type { createClient } from "@/lib/supabase/server";

type ServerClient = Awaited<ReturnType<typeof createClient>>;

export type ProfileSaveError = { code?: string; message: string };

/**
 * Updates the user's own profile row with their session (row-level security
 * and column grants apply). Asks for the row back, so an update that
 * matched no row (a policy or grant problem) counts as a failure instead of
 * a silent success. Failures are logged with the real database error.
 */
export async function updateOwnProfile(
  supabase: ServerClient,
  userId: string,
  values: Record<string, unknown>,
): Promise<ProfileSaveError | null> {
  const { data, error } = await supabase
    .from("profiles")
    .update(values)
    .eq("id", userId)
    .select("id");
  if (error || !data?.length) {
    console.error("[profile] update failed", {
      columns: Object.keys(values),
      code: error?.code,
      message: error?.message ?? "no row updated",
      details: error?.details,
      hint: error?.hint,
    });
    return { code: error?.code, message: error?.message ?? "no row updated" };
  }
  return null;
}

/**
 * After a profile change: drop cached copies of the pages that show it, so
 * neither the server nor the browser's router cache serves the old value.
 */
export function revalidateProfilePages() {
  // "layout": /profile and every sub-page (goal, daily goal, edit, …).
  revalidatePath("/profile", "layout");
  revalidatePath("/"); // Home shows the exam countdown
}
