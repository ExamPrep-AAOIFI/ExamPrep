"use server";

import { refresh, revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { updateUsername } from "@/app/auth/username-actions";
import { friendlyAuthError } from "@/lib/auth/errors";
import { DAILY_GOALS, getCurrentUser, type DailyGoal } from "@/lib/auth/profile";
import { REVIEW_SIZES } from "@/lib/practice/settings";
import { USERNAME_COOKIE } from "@/lib/auth/username-gate";
import { FEEDBACK_BUCKET } from "@/lib/help/feedback";
import { usernameProblem } from "@/lib/auth/username";
import { isValidTimeZone, todayIn } from "@/lib/profile/dates";
import { revalidateProfilePages, updateOwnProfile } from "@/lib/profile/save";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/*
 * Profile settings. Each one checks who the user is and writes with the
 * user's own session: row-level security and the column grants on profiles
 * decide what may change (never the role). Only account deletion and
 * activity minutes use the admin client.
 */

async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

async function updateProfile(values: Record<string, unknown>): Promise<string | null> {
  const user = await requireUser();
  const supabase = await createClient();
  const failed = await updateOwnProfile(supabase, user.id, values);
  if (failed) return "Could not save. Please try again.";
  revalidateProfilePages();
  refresh();
  return null;
}

export async function setGoal(goal: "learn" | "cpss"): Promise<string | null> {
  if (goal !== "learn" && goal !== "cpss") return "Please choose a goal.";
  return updateProfile({ goal });
}

export async function setExamDate(date: string | null): Promise<string | null> {
  if (date !== null && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return "Please enter a valid date.";
  if (date && Number.isNaN(Date.parse(`${date}T00:00:00Z`))) return "Please enter a valid date.";
  return updateProfile({ exam_date: date });
}

export async function setDailyGoal(minutes: number): Promise<string | null> {
  if (!DAILY_GOALS.includes(minutes as DailyGoal)) return "Please choose 5, 10, 15 or 20 minutes.";
  return updateProfile({ daily_goal_minutes: minutes });
}

/** Profile → Daily review: how many items a day (5, 10, 20 or 30). */
export async function setDailyReviewSize(size: number): Promise<string | null> {
  if (!(REVIEW_SIZES as readonly number[]).includes(size)) return "Please choose 5, 10, 20 or 30.";
  const problem = await updateProfile({ daily_review_size: size });
  if (!problem) revalidatePath("/practice", "layout");
  return problem;
}

export type DetailsState = { error?: string; saved?: boolean };

/** Profile → Edit: name and username. */
export async function saveDetails(_prev: DetailsState, formData: FormData): Promise<DetailsState> {
  const user = await requireUser();
  const name = String(formData.get("name") ?? "").trim();
  const username = String(formData.get("username") ?? "").trim();
  if (!name) return { error: "Please enter your name." };
  if (name.length > 80) return { error: "Please keep your name under 80 characters." };
  const problem = usernameProblem(username);
  if (problem) return { error: `Username: ${problem}` };

  if (username !== user.username) {
    const usernameError = await updateUsername(username);
    if (usernameError) return { error: usernameError };
  }
  if (name !== user.displayName) {
    const error = await updateProfile({ display_name: name });
    if (error) return { error };
  }
  revalidateProfilePages();
  redirect("/profile");
}

const AVATAR_BUCKET = "avatars";

/**
 * Saves a photo uploaded to avatars/<user id>/... (or removes the photo
 * when `path` is null) and deletes the user's older photo files.
 */
export async function saveAvatar(path: string | null): Promise<string | null> {
  const user = await requireUser();
  const supabase = await createClient();
  if (path !== null && !new RegExp(`^${user.id}/[A-Za-z0-9._-]{1,80}$`).test(path)) {
    return "That photo could not be saved.";
  }
  const storage = supabase.storage.from(AVATAR_BUCKET);
  const avatarUrl = path ? storage.getPublicUrl(path).data.publicUrl : null;
  const failed = await updateOwnProfile(supabase, user.id, { avatar_url: avatarUrl });
  if (failed) return "Your photo could not be saved. Please try again.";

  // Tidy up: keep only the new file.
  const { data: files } = await storage.list(user.id, { limit: 100 });
  const old = (files ?? []).map((f) => `${user.id}/${f.name}`).filter((p) => p !== path);
  if (old.length) await storage.remove(old);
  revalidateProfilePages();
  refresh();
  return null;
}

/**
 * Adds one active minute for today (in the user's time zone). Called by
 * the activity tracker on lesson and quiz pages after each minute the tab
 * is visible. The database adds at most one minute every 55 seconds.
 */
export async function recordActivity(browserTimeZone: string): Promise<void> {
  if (!getSupabaseEnv()) return;
  const user = await getCurrentUser();
  if (!user) return;
  const db = createAdminClient();
  if (!db) return;

  let zone = user.timeZone;
  if (!isValidTimeZone(zone) && isValidTimeZone(browserTimeZone)) {
    zone = browserTimeZone;
    const supabase = await createClient();
    await updateOwnProfile(supabase, user.id, { time_zone: zone });
  }
  const { error } = await db.rpc("record_activity_minute", {
    p_user: user.id,
    p_day: todayIn(zone),
    p_goal: user.dailyGoalMinutes,
  });
  if (error) console.error("[activity] record failed", { code: error.code, message: error.message });
}

export type DeleteState = { error?: string };

/**
 * Deletes the account: photo files first, then the auth user. Every table
 * row goes with it (on delete cascade). Needs the secret key.
 */
export async function deleteAccount(_prev: DeleteState, formData: FormData): Promise<DeleteState> {
  const user = await requireUser();
  if (String(formData.get("confirm") ?? "").trim() !== "DELETE") {
    return { error: "Type DELETE in capital letters to confirm." };
  }
  const db = createAdminClient();
  if (!db) {
    return {
      error:
        "Account deletion isn't set up yet: the server needs SUPABASE_SECRET_KEY. Please contact us to delete your account.",
    };
  }

  // Photos and Contact us screenshots, each in the user's own folder.
  for (const bucket of [AVATAR_BUCKET, FEEDBACK_BUCKET]) {
    const storage = db.storage.from(bucket);
    const { data: files } = await storage.list(user.id, { limit: 1000 });
    if (files?.length) await storage.remove(files.map((f) => `${user.id}/${f.name}`));
  }

  const { error } = await db.auth.admin.deleteUser(user.id);
  if (error) return { error: "Your account could not be deleted. Please try again, or contact us." };

  const supabase = await createClient();
  await supabase.auth.signOut();
  const jar = await cookies();
  jar.delete(USERNAME_COOKIE);
  redirect("/?account=deleted");
}

/**
 * Bookmarks and notes are written from the browser (row-level security).
 * Afterwards the lesson card calls this, so Profile → Bookmarks and notes
 * isn't served from a cache on the next visit.
 */
export async function marksChanged(): Promise<void> {
  const user = await getCurrentUser();
  if (user) {
    revalidatePath("/profile");
    revalidatePath("/profile/bookmarks");
  }
}

export type PasswordState = { error?: string; saved?: boolean };

const PASSWORD_MIN = 8;

/**
 * Profile → Account: change the password with Supabase Auth. The current
 * password is checked first (signing in again also counts as a recent
 * login, which "Secure password change" asks for).
 */
export async function changePassword(_prev: PasswordState, formData: FormData): Promise<PasswordState> {
  const user = await requireUser();
  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (!current) return { error: "Please enter your current password." };
  if (next.length < PASSWORD_MIN) return { error: `Your new password needs at least ${PASSWORD_MIN} characters.` };
  if (next.length > 72) return { error: "Please use a password of at most 72 characters." };
  if (next !== confirm) return { error: "The two new passwords don't match." };
  if (next === current) return { error: "Your new password must be different from the current one." };

  const supabase = await createClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({ email: user.email, password: current });
  if (signInError) {
    if (signInError.code === "invalid_credentials") return { error: "Your current password isn't right." };
    return { error: friendlyAuthError(signInError) };
  }
  const { error } = await supabase.auth.updateUser({ password: next });
  if (error) {
    if (error.code === "same_password") return { error: "Your new password must be different from the current one." };
    return { error: friendlyAuthError(error) };
  }
  return { saved: true };
}
