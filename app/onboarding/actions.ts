"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";

import { getCurrentUser } from "@/lib/auth/profile";
import {
  DAILY_GOALS,
  LEARNER_ROLES,
  STUDY_TIMES,
  type DailyGoal,
  type LearnerRole,
  type StudyTime,
} from "@/lib/auth/profile-types";
import { USERNAME_COOKIE } from "@/lib/auth/username-gate";
import { revalidateProfilePages, updateOwnProfile } from "@/lib/profile/save";
import { modeFromGoal } from "@/lib/mode";
import { setModeCookie } from "@/lib/mode-server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type OnboardingAnswers = {
  role: string | null;
  goal: string;
  examDate: string | null;
  dailyGoal: number;
  studyTime: string | null;
};

/**
 * "Hold to begin my journey": saves the welcome answers and marks the
 * student as onboarded, so the proxy stops sending them to /onboarding.
 * Returns an error message, or null.
 */
export async function completeOnboarding(answers: OnboardingAnswers): Promise<string | null> {
  const user = await getCurrentUser();
  if (!user) return "Please log in again.";

  const values: Record<string, unknown> = {};
  if (answers.role && LEARNER_ROLES.includes(answers.role as LearnerRole)) values.learner_role = answers.role;
  if (answers.goal === "learn" || answers.goal === "cpss") values.goal = answers.goal;
  if (answers.goal === "cpss") {
    const date = answers.examDate;
    values.exam_date = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null;
  }
  if (DAILY_GOALS.includes(answers.dailyGoal as DailyGoal)) values.daily_goal_minutes = answers.dailyGoal;
  values.study_time = answers.studyTime && STUDY_TIMES.includes(answers.studyTime as StudyTime) ? answers.studyTime : null;

  const supabase = await createClient();
  const failed = await updateOwnProfile(supabase, user.id, values);
  if (failed) return "Your answers couldn't be saved. Please try again.";

  // onboarded_at is not a column students may write: the server sets it.
  const admin = createAdminClient();
  if (!admin) return "StudyHub isn't fully set up yet. Please try again later.";
  const { error } = await admin.from("profiles").update({ onboarded_at: new Date().toISOString() }).eq("id", user.id);
  if (error) {
    console.error("[onboarding] could not finish", { code: error.code, message: error.message });
    return "Something went wrong. Please try again.";
  }

  // The proxy may skip its profile lookup from now on.
  (await cookies()).set(USERNAME_COOKIE, user.id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  await setModeCookie(modeFromGoal(answers.goal));
  revalidateProfilePages();
  revalidatePath("/", "layout");
  return null;
}
