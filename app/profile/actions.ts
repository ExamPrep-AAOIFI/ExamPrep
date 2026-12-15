"use server";

import { refresh, revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { updateUsername } from "@/app/auth/username-actions";
import { friendlyAuthError } from "@/lib/auth/errors";
import { DAILY_GOALS, getCurrentUser, type DailyGoal } from "@/lib/auth/profile";
import {
  LEARNER_ROLES,
  PROFILE_VISIBILITIES,
  STUDY_TIMES,
  type LearnerRole,
  type ProfileVisibility,
  type StudyTime,
} from "@/lib/auth/profile-types";
import { isLocale } from "@/lib/i18n/config";
import { isCountryCode } from "@/lib/profile/country";
import { modeFromGoal } from "@/lib/mode";
import { setModeCookie } from "@/lib/mode-server";
import { planRoutes } from "@/lib/plan/routes";
import { REVIEW_SIZES } from "@/lib/practice/settings";
import { cleanName } from "@/lib/clean-name";
import { isPushServiceEndpoint, PUSH_MAX_DEVICES, PUSH_SWITCHES } from "@/lib/push/settings";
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
 * decide what may change (never the role). Only account deletion, activity
 * minutes and push subscriptions use the admin client.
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

/** Profile → Goal: the goal and (for CPSS) the exam date, saved together with one button. */
export async function saveGoalAndDate(goal: "learn" | "cpss", date: string | null): Promise<string | null> {
  if (goal !== "learn" && goal !== "cpss") return "Please choose a goal.";
  if (date !== null && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`)))) {
    return "Please enter a valid date.";
  }
  const problem = await updateProfile(goal === "cpss" ? { goal, exam_date: date } : { goal });
  if (!problem) {
    await setModeCookie(modeFromGoal(goal));
    revalidatePath("/", "layout");
    revalidatePath(planRoutes.plan);
    revalidatePath("/learn");
    revalidatePath("/standards", "layout");
  }
  return problem;
}

/** Profile → Goal: role, study time and rest day, saved together with one button. */
export async function saveAboutYou(role: string | null, studyTime: string | null, restDay: number): Promise<string | null> {
  const values: Record<string, unknown> = {};
  if (role !== null) {
    if (!(LEARNER_ROLES as readonly string[]).includes(role)) return "Please choose an answer.";
    values.learner_role = role;
  }
  if (studyTime !== null && !(STUDY_TIMES as readonly string[]).includes(studyTime)) return "Please choose a time.";
  values.study_time = studyTime;
  if (!Number.isInteger(restDay) || restDay < 0 || restDay > 6) return "Please choose a rest day.";
  values.rest_day = restDay;
  const problem = await updateProfile(values);
  if (!problem) revalidatePath(planRoutes.plan);
  return problem;
}

export async function setDailyGoal(minutes: number): Promise<string | null> {
  if (!DAILY_GOALS.includes(minutes as DailyGoal)) return "Please choose 5, 10, 15 or 20 minutes.";
  return updateProfile({ daily_goal_minutes: minutes });
}

/** Profile → Goal: "What brings you to StudyHub?" */
export async function setLearnerRole(role: string): Promise<string | null> {
  if (!LEARNER_ROLES.includes(role as LearnerRole)) return "Please choose one option.";
  return updateProfile({ learner_role: role });
}

/** Profile → Goal: when the student plans to study (null clears it). */
export async function setStudyTime(time: string | null): Promise<string | null> {
  if (time !== null && !STUDY_TIMES.includes(time as StudyTime)) return "Please choose a time.";
  return updateProfile({ study_time: time });
}

/** Profile → Goal: the weekly rest day of the study plan (0 = Sunday … 6 = Saturday). */
export async function setRestDay(day: number): Promise<string | null> {
  if (!Number.isInteger(day) || day < 0 || day > 6) return "Please choose a day.";
  const problem = await updateProfile({ rest_day: day });
  if (!problem) revalidatePath(planRoutes.plan);
  return problem;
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
  const name = cleanName(String(formData.get("name") ?? ""));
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
  // Minutes and streaks belong to CPSS mode.
  if (user.goal !== "cpss") return;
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

/**
 * Minutes studied offline (lessons saved on the device), sent once the app is
 * back online: [{ day: "YYYY-MM-DD", minutes }]. Only the last 7 days count,
 * at most 240 offline minutes a day (record_offline_minutes). Returns the
 * minutes accepted.
 */
export async function recordOfflineMinutes(entries: { day: string; minutes: number }[]): Promise<number> {
  if (!getSupabaseEnv() || !Array.isArray(entries)) return 0;
  const user = await getCurrentUser();
  if (!user) return 0;
  // Not counted outside CPSS mode; 0 also clears the device's queue.
  if (user.goal !== "cpss") return entries.length;
  const db = createAdminClient();
  if (!db) return 0;
  const today = todayIn(user.timeZone);
  const earliest = new Date(`${today}T00:00:00Z`);
  earliest.setUTCDate(earliest.getUTCDate() - 7);
  const earliestDay = earliest.toISOString().slice(0, 10);
  let accepted = 0;
  for (const entry of entries.slice(0, 10)) {
    const day = typeof entry?.day === "string" ? entry.day : "";
    const minutes = Math.floor(Number(entry?.minutes));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day < earliestDay || day > today) continue;
    if (!Number.isFinite(minutes) || minutes <= 0) continue;
    const { data, error } = await db.rpc("record_offline_minutes", {
      p_user: user.id,
      p_day: day,
      p_minutes: Math.min(minutes, 240),
      p_goal: user.dailyGoalMinutes,
    });
    if (error) console.error("[activity] offline minutes failed", { code: error.code, message: error.message });
    else accepted += Number(data) || 0;
  }
  return accepted;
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

/** Profile → Weekly league: "Hide me from the league" (points still count). */
export async function setLeagueHidden(hidden: boolean): Promise<string | null> {
  const problem = await updateProfile({ league_hidden: Boolean(hidden) });
  if (!problem) revalidatePath("/challenge", "layout");
  return problem;
}

/** Profile → Privacy: who can see my profile. */
export async function setProfileVisibility(value: string): Promise<string | null> {
  if (!PROFILE_VISIBILITIES.includes(value as ProfileVisibility)) return "Please choose one of the options.";
  const problem = await updateProfile({ profile_visibility: value });
  if (!problem) revalidatePath("/u", "layout");
  return problem;
}

/** Profile → Privacy: show my certificate on my profile. */
export async function setShowCertificate(show: boolean): Promise<string | null> {
  const problem = await updateProfile({ show_certificate: Boolean(show) });
  if (!problem) revalidatePath("/u", "layout");
  return problem;
}

/** Edit profile → Country (optional): an ISO code, or null to remove it. */
export async function setCountry(code: string | null): Promise<string | null> {
  if (code !== null && !isCountryCode(code)) return "Please choose a country from the list.";
  const problem = await updateProfile({ country: code });
  if (!problem) {
    revalidatePath("/u", "layout");
    revalidatePath("/challenge", "layout");
  }
  return problem;
}

/** Profile → Settings → Language. */
export async function setLanguage(locale: string): Promise<string | null> {
  if (!isLocale(locale)) return "Please choose a language from the list.";
  return updateProfile({ language: locale });
}

/** Profile → Notifications: one switch. */
export async function setPushSwitch(key: string, on: boolean): Promise<string | null> {
  const item = PUSH_SWITCHES.find((s) => s.key === key);
  if (!item) return "Unknown setting.";
  return updateProfile({ [item.column]: Boolean(on) });
}

/** Saves this browser's push subscription for the signed-in user. */
export async function savePushSubscription(input: {
  endpoint: string;
  p256dh: string;
  auth: string;
  userAgent?: string;
}): Promise<string | null> {
  const user = await requireUser();
  const admin = createAdminClient();
  if (!admin) return "Notifications are not available right now.";
  const endpoint = String(input?.endpoint ?? "");
  const p256dh = String(input?.p256dh ?? "");
  const auth = String(input?.auth ?? "");
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return "This browser gave us an invalid subscription.";
  }
  if (url.protocol !== "https:" || endpoint.length > 1000 || !isPushServiceEndpoint(endpoint)) {
    return "This browser gave us an invalid subscription.";
  }
  if (!/^[A-Za-z0-9_-]{80,100}$/.test(p256dh) || !/^[A-Za-z0-9_-]{16,40}$/.test(auth)) {
    return "This browser gave us an invalid subscription.";
  }
  const { count } = await admin.from("push_subscriptions").select("id", { count: "exact", head: true }).eq("user_id", user.id);
  if ((count ?? 0) >= PUSH_MAX_DEVICES) {
    // Make room: forget the oldest device.
    const { data: oldest } = await admin
      .from("push_subscriptions")
      .select("id")
      .eq("user_id", user.id)
      .order("created_at")
      .limit(1);
    if (oldest?.[0]) await admin.from("push_subscriptions").delete().eq("id", oldest[0].id).eq("user_id", user.id);
  }
  // The same browser may have belonged to another account before.
  await admin.from("push_subscriptions").delete().eq("endpoint", endpoint);
  const { error } = await admin.from("push_subscriptions").insert({
    user_id: user.id,
    endpoint,
    p256dh,
    auth,
    user_agent: String(input?.userAgent ?? "").slice(0, 300) || null,
  });
  if (error) {
    console.error("[push] save failed", { code: error.code, message: error.message });
    return "Could not turn on notifications. Please try again.";
  }
  revalidatePath("/profile", "layout");
  return null;
}

/** Forgets this browser's subscription (Turn off on this device). */
export async function removePushSubscription(endpoint: string): Promise<string | null> {
  const user = await requireUser();
  const admin = createAdminClient();
  if (!admin) return "Notifications are not available right now.";
  await admin.from("push_subscriptions").delete().eq("endpoint", String(endpoint)).eq("user_id", user.id);
  revalidatePath("/profile", "layout");
  return null;
}
