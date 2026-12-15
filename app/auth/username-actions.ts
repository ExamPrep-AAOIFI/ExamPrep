"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth/profile";
import { USERNAME_COOKIE } from "@/lib/auth/username-gate";
import { usernameProblem, type UsernameCheck } from "@/lib/auth/username";
import { safeNextPath } from "@/lib/safe-path";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { revalidateProfilePages, updateOwnProfile } from "@/lib/profile/save";
import { createClient } from "@/lib/supabase/server";

/**
 * Live "available / taken" check for the sign-up and username forms.
 * Profiles are private, so this asks the username_available() database
 * function. A signed-in user's own current name counts as available.
 */
export async function checkUsername(name: string): Promise<UsernameCheck> {
  const value = String(name ?? "").trim();
  if (usernameProblem(value)) return "invalid";
  if (!getSupabaseEnv()) return "unknown";
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("username_available", { name: value });
  if (error) return "unknown";
  if (data === true) return "available";
  const user = await getCurrentUser();
  if (user?.username && user.username.toLowerCase() === value.toLowerCase()) return "available";
  return "taken";
}

export type UsernameFormState = { error?: string; value?: string };

/** Saves the signed-in user's username, then continues to `next`. */
export async function saveUsername(
  _prev: UsernameFormState,
  formData: FormData,
): Promise<UsernameFormState> {
  const value = String(formData.get("username") ?? "").trim();
  const next = safeNext(String(formData.get("next") ?? ""));
  const problem = usernameProblem(value);
  if (problem) return { error: problem, value };

  const result = await updateUsername(value);
  if (result) return { error: result, value };
  redirect(next);
}

/**
 * Sets the current user's username. Returns an error message, or null when
 * saved. Also marks the username as chosen for the proxy's gate.
 */
export async function updateUsername(value: string): Promise<string | null> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const supabase = await createClient();
  const error = await updateOwnProfile(supabase, user.id, { username: value });
  if (error) {
    if (error.code === "23505") return "That username is taken. Try another one.";
    if (error.code === "23514") return "That username isn't allowed. Try another one.";
    return "Your username could not be saved. Please try again.";
  }
  revalidateProfilePages();
  (await cookies()).set(USERNAME_COOKIE, user.id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return null;
}

/** Only same-site paths, never another site. */
function safeNext(next: string): string {
  return safeNextPath(next);
}
