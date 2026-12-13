"use server";

import { getCurrentUser } from "@/lib/auth/profile";
import { createClient } from "@/lib/supabase/server";

/** Marks all of the user's notifications read (opening the page reads them). */
export async function markNotificationsRead(): Promise<boolean> {
  const user = await getCurrentUser();
  if (!user) return false;
  const supabase = await createClient();
  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", user.id)
    .is("read_at", null);
  return !error;
}
