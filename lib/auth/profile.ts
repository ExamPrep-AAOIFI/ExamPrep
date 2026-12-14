import { prefsOf, type PushPrefs } from "@/lib/push/settings";
import "server-only";

import { redirect } from "next/navigation";
import { connection } from "next/server";

import { DEFAULT_LOCALE, isLocale, type Locale } from "@/lib/i18n/config";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

import { DEFAULT_REVIEW_SIZE, REVIEW_SIZES, type ReviewSize } from "@/lib/practice/settings";

import {
  DAILY_GOALS,
  DEFAULT_PROFILE_VISIBILITY,
  PROFILE_VISIBILITIES,
  ROLES,
  type DailyGoal,
  type Goal,
  type ProfileVisibility,
  type Role,
} from "./profile-types";

export { DAILY_GOALS, GOALS, ROLES } from "./profile-types";
export type { DailyGoal, Goal, Role } from "./profile-types";


/** Signs a suspended user out, then shows /suspended. */
export const SUSPENDED_SIGN_OUT_PATH = "/auth/suspended";

export type CurrentUser = {
  id: string;
  email: string;
  displayName: string;
  /** Null until chosen (the proxy then sends the user to /choose-username). */
  username: string | null;
  avatarUrl: string | null;
  role: Role;
  goal: Goal;
  dailyGoalMinutes: DailyGoal;
  /** "YYYY-MM-DD", for the CPSS goal. */
  examDate: string | null;
  /** IANA time zone, e.g. "Asia/Tashkent"; saved from the browser on first activity. */
  timeZone: string | null;
  /** Items in the daily review (5, 10, 20 or 30). */
  dailyReviewSize: ReviewSize;
  /** "Hide me from the league" (still earns points). */
  leagueHidden: boolean;
  /** Profile → Notifications switches. */
  pushPrefs: PushPrefs;
  /** Profile → Privacy: who can see the public profile. */
  profileVisibility: ProfileVisibility;
  /** Profile → Privacy: show the certificate on the public profile. */
  showCertificate: boolean;
  /** ISO 3166-1 alpha-2 code, e.g. "MY", or null. */
  country: string | null;
  /** Interface language (Profile → Settings → Language). */
  language: Locale;
  /** False when the profile row is missing (for example, the migration has not been run). */
  hasProfile: boolean;
};

/**
 * Returns the signed-in user with their profile, or null when signed out or
 * when Supabase is not configured.
 *
 * Reads cookies, so call it from a component inside <Suspense> (or from a
 * Server Function / Route Handler). The role always comes from the profiles
 * table, never from user metadata, because users can edit their metadata.
 * A suspended user is redirected to SUSPENDED_SIGN_OUT_PATH instead.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  // Always run per request, even when Supabase is not configured.
  await connection();

  if (!getSupabaseEnv()) {
    return null;
  }

  const supabase = await createClient();
  // getClaims() verifies the login token; never trust getSession() on the server.
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data) {
    return null;
  }

  const claims = data.claims;
  const id = claims.sub;
  const email = typeof claims.email === "string" ? claims.email : "";

  // "*" so this still works before newer profile columns exist.
  const { data: row } = await supabase.from("profiles").select("*").eq("id", id).maybeSingle();
  const profile = row as Record<string, unknown> | null;

  // A suspended account (Profile → Admin → Users) is signed out at once,
  // even while its old login token is still valid: /auth/suspended signs
  // out and shows the calm "suspended" page.
  if (profile?.suspended_at) {
    redirect(SUSPENDED_SIGN_OUT_PATH);
  }

  const metadataName =
    typeof claims.user_metadata?.display_name === "string"
      ? claims.user_metadata.display_name
      : "";

  return {
    id,
    email,
    displayName:
      (typeof profile?.display_name === "string" && profile.display_name) ||
      metadataName ||
      email.split("@")[0] ||
      "there",
    username: typeof profile?.username === "string" ? profile.username : null,
    avatarUrl: typeof profile?.avatar_url === "string" ? profile.avatar_url : null,
    role: isRole(profile?.role) ? profile.role : "student",
    goal: profile?.goal === "cpss" ? "cpss" : "learn",
    dailyGoalMinutes: DAILY_GOALS.includes(Number(profile?.daily_goal_minutes) as DailyGoal)
      ? (Number(profile?.daily_goal_minutes) as DailyGoal)
      : 10,
    examDate: typeof profile?.exam_date === "string" ? profile.exam_date : null,
    timeZone: typeof profile?.time_zone === "string" ? profile.time_zone : null,
    dailyReviewSize: REVIEW_SIZES.includes(Number(profile?.daily_review_size) as ReviewSize)
      ? (Number(profile?.daily_review_size) as ReviewSize)
      : DEFAULT_REVIEW_SIZE,
    leagueHidden: profile?.league_hidden === true,
    pushPrefs: prefsOf(profile),
    profileVisibility: PROFILE_VISIBILITIES.includes(profile?.profile_visibility as ProfileVisibility)
      ? (profile?.profile_visibility as ProfileVisibility)
      : DEFAULT_PROFILE_VISIBILITY,
    showCertificate: profile?.show_certificate === true,
    country: typeof profile?.country === "string" && /^[A-Z]{2}$/.test(profile.country) ? profile.country : null,
    language: isLocale(profile?.language) ? profile.language : DEFAULT_LOCALE,
    hasProfile: Boolean(profile),
  };
}

function isRole(value: unknown): value is Role {
  return ROLES.includes(value as Role);
}
