"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth/profile";
import { isOnPathway } from "@/lib/learning/progress";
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
 *
 * It redirects to the quiz URL with the attempt id (`?attempt=`): a URL the
 * browser has never cached, so the questions show straight away instead of
 * a stale "Start the quiz" screen.
 */
export async function startQuiz(slug: string, position: number): Promise<void> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const total = lessonInRange(slug, position);
  if (!total) redirect("/learn");
  // Quizzes belong to the CPSS exam pathway.
  if (!isOnPathway(user)) redirect(routes.lesson(slug, position));
  const db = createAdminClient();
  if (!db) redirect(`${routes.quiz(slug, position)}?error=setup`);

  let target: string;
  try {
    if (!(await isLessonUnlocked(db, user.id, slug, position, total))) {
      target = routes.lesson(slug, position);
    } else {
      const attempt =
        (await getOpenAttempt(db, user.id, slug, position)) ??
        (await createAttempt(db, user.id, slug, position));
      target = routes.quiz(slug, position, attempt.id);
    }
  } catch (error) {
    console.error("[quiz] start failed", { slug, position, error });
    redirect(`${routes.quiz(slug, position)}?error=start`);
  }
  revalidateLesson(slug, position);
  redirect(target);
}

/** Pages that show this lesson's quiz state: path, lesson, quiz and Home. */
function revalidateLesson(slug: string, position: number) {
  revalidatePath(routes.quiz(slug, position));
  revalidatePath(routes.lesson(slug, position));
  revalidatePath(routes.standard(slug));
  revalidatePath("/");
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
    revalidateLesson(attempt.standard, attempt.lesson);
    // The next lesson may have just unlocked.
    revalidatePath(routes.lesson(attempt.standard, attempt.lesson + 1));
    revalidatePath("/profile");
    // Wrong answers join the daily review.
    revalidatePath("/practice", "layout");
  } catch (error) {
    console.error("[quiz] submit failed", { attemptId, error });
    return { message: "Something went wrong while grading. Please try again." };
  }
  redirect(path);
}
