import { prefsOf, type PushPrefs } from "@/lib/push/settings";
import "server-only";

import { redirect } from "next/navigation";
import { connection } from "next/server";

import { DEFAULT_LOCALE, isLocale, type Locale } from "@/lib/i18n/config";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

import { readProfile, type ProfileClient } from "./read-profile";

import { DEFAULT_REST_DAY } from "@/lib/plan/settings";
import { DEFAULT_REVIEW_SIZE, REVIEW_SIZES, type ReviewSize } from "@/lib/practice/settings";

import {
  DAILY_GOALS,
  DEFAULT_PROFILE_VISIBILITY,
  LEARNER_ROLES,
  PROFILE_VISIBILITIES,
  ROLES,
  STUDY_TIMES,
  type DailyGoal,
  type Goal,
  type LearnerRole,
  type ProfileVisibility,
  type Role,
  type StudyTime,
} from "./profile-types";

export { DAILY_GOALS, GOALS, ROLES } from "./profile-types";
export type { DailyGoal, Goal, LearnerRole, Role, StudyTime } from "./profile-types";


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
  /** Weekly rest day for the study plan: 0 = Sunday … 6 = Saturday. */
  restDay: number;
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
  /** "What brings you to StudyHub?", or null until chosen. */
  learnerRole: LearnerRole | null;
  /** When they plan to study, or null. */
  studyTime: StudyTime | null;
  /** Finished the welcome steps (or had an account before them). */
  onboarded: boolean;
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

  // The cast skips a structural check that is too deep for TypeScript.
  const profile = await readProfile(supabase as unknown as ProfileClient, id);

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
    restDay:
      Number.isInteger(Number(profile?.rest_day)) && Number(profile?.rest_day) >= 0 && Number(profile?.rest_day) <= 6 && profile?.rest_day != null
        ? Number(profile.rest_day)
        : DEFAULT_REST_DAY,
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
    learnerRole: LEARNER_ROLES.includes(profile?.learner_role as LearnerRole) ? (profile?.learner_role as LearnerRole) : null,
    studyTime: STUDY_TIMES.includes(profile?.study_time as StudyTime) ? (profile?.study_time as StudyTime) : null,
    // Missing column (migration not run yet) counts as onboarded.
    onboarded: !profile || !("onboarded_at" in profile) || Boolean(profile.onboarded_at),
    hasProfile: Boolean(profile),
  };
}

function isRole(value: unknown): value is Role {
  return ROLES.includes(value as Role);
}
