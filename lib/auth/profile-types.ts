/** Profile values shared by server and browser code. */

export const ROLES = ["student", "reviewer", "admin"] as const;
export type Role = (typeof ROLES)[number];

export const GOALS = ["learn", "cpss"] as const;
export type Goal = (typeof GOALS)[number];

export const DAILY_GOALS = [5, 10, 15, 20] as const;
export type DailyGoal = (typeof DAILY_GOALS)[number];

/** Daily review size (Profile → Daily review); see lib/practice/settings.ts. */
export { REVIEW_SIZES, type ReviewSize } from "@/lib/practice/settings";
