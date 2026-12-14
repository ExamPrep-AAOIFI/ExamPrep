/** Profile values shared by server and browser code. */

export const ROLES = ["student", "reviewer", "admin"] as const;
export type Role = (typeof ROLES)[number];

export const GOALS = ["learn", "cpss"] as const;
export type Goal = (typeof GOALS)[number];

export const DAILY_GOALS = [5, 10, 15, 20] as const;
export type DailyGoal = (typeof DAILY_GOALS)[number];

/** Daily review size (Profile → Daily review); see lib/practice/settings.ts. */
export { REVIEW_SIZES, type ReviewSize } from "@/lib/practice/settings";

/** Profile → Privacy: who can see a student's public profile (/u/<username>). */
export const PROFILE_VISIBILITIES = ["everyone", "friends", "private"] as const;
export type ProfileVisibility = (typeof PROFILE_VISIBILITIES)[number];
export const DEFAULT_PROFILE_VISIBILITY: ProfileVisibility = "friends";
export const PROFILE_VISIBILITY_LABELS: Record<ProfileVisibility, { label: string; description: string }> = {
  everyone: { label: "Everyone", description: "Anyone with the link, signed in or not." },
  friends: { label: "Friends only", description: "Only people you are friends with." },
  private: { label: "Only me", description: "Nobody else sees your profile." },
};
