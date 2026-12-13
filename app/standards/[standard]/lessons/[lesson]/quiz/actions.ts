"use server";

import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth/profile";
import { getLessons, getStandard } from "@/lib/content/load";
import { routes } from "@/lib/content/routes";
import {
  createAttempt,
  getAttempt,
  getOpenAttempt,
  gradeAndSave,
  isLessonUnlocked,
} from "@/lib/learning/attempts";
import { createAdminClient, MISSING_SECRET_MESSAGE } from "@/lib/supabase/admin";

function lessonInRange(slug: string, position: number) {
  const total = getLessons(slug).length;
  return getStandard(slug) && Number.isInteger(position) && position >= 1 && position <= total
    ? total
    : 0;
}

/**
 * Starts the lesson quiz: reuses the open attempt, or draws a new set of
 * questions. "Try again" calls this too. Locked lessons have no quiz.
 */
export async function startQuiz(slug: string, position: number): Promise<void> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const total = lessonInRange(slug, position);
  if (!total) redirect("/learn");
  const db = createAdminClient();
  if (!db) redirect(`${routes.quiz(slug, position)}?error=setup`);

  let failed = false;
  try {
    if (!(await isLessonUnlocked(db, user.id, slug, position, total))) {
      failed = true;
    } else if (!(await getOpenAttempt(db, user.id, slug, position))) {
      await createAttempt(db, user.id, slug, position);
    }
  } catch (error) {
    console.error(error);
    redirect(`${routes.quiz(slug, position)}?error=start`);
  }
  redirect(failed ? routes.lesson(slug, position) : routes.quiz(slug, position));
}

export type SubmitState = { message: string } | undefined;

/** Grades an attempt on the server, saves it, and opens the results. */
export async function submitQuiz(
  attemptId: string,
  answers: number[],
): Promise<SubmitState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const db = createAdminClient();
  if (!db) return { message: MISSING_SECRET_MESSAGE };
  if (!Array.isArray(answers) || answers.length > 100) {
    return { message: "Please answer every question before submitting." };
  }

  let path: string;
  try {
    const attempt = await getAttempt(db, user.id, String(attemptId));
    if (!attempt) return { message: "This quiz could not be found. Please start it again." };
    const result = await gradeAndSave(db, user.id, attempt, answers.map(Number));
    if (!result.ok) return { message: result.message };
    path = routes.quizResults(attempt.standard, attempt.lesson, attempt.id);
  } catch (error) {
    console.error(error);
    return { message: "Something went wrong while grading. Please try again." };
  }
  redirect(path);
}
