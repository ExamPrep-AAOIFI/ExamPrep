"use server";

import { refresh, revalidatePath } from "next/cache";

import { getCurrentUser } from "@/lib/auth/profile";
import { profileRoutes } from "@/lib/profile/routes";
import { createClient } from "@/lib/supabase/server";

/** Takes a word out of the student's word bank, so lessons underline it again. */
export async function forgetWord(standard: string, id: string): Promise<string | null> {
  const user = await getCurrentUser();
  if (!user) return "Please log in again.";
  if (typeof standard !== "string" || typeof id !== "string" || standard.length > 20 || id.length > 120) {
    return "That word wasn't found.";
  }
  const supabase = await createClient();
  const { error } = await supabase
    .from("understood_words")
    .delete()
    .eq("user_id", user.id)
    .eq("standard", standard)
    .eq("item_id", id);
  if (error) return "That didn't work. Please try again.";
  revalidatePath(profileRoutes.words);
  refresh();
  return null;
}
