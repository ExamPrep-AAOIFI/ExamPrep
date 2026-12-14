"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth/profile";
import { certificateRoutes } from "@/lib/certificates/routes";
import { getStandard, getStandards } from "@/lib/content/load";
import { routes } from "@/lib/content/routes";
import { standardOpenFor } from "@/lib/learning/standard-access";
import { allLessonsPassed, createTest, getOpenTest, getTest, gradeTest } from "@/lib/learning/standard-test";
import { createAdminClient, MISSING_SECRET_MESSAGE } from "@/lib/supabase/admin";

/**
 * Starts the standard test (or reopens the unsubmitted one) once every
 * lesson of an open standard is passed, then opens it at a fresh URL
 * (`?attempt=`). "Try again" calls this too.
 */
export async function startStandardTest(slug: string): Promise<void> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!getStandard(slug)) redirect("/learn");
  const db = createAdminClient();
  if (!db) redirect(`${routes.standardTest(slug)}?error=setup`);

  let target: string;
  try {
    const ready = (await standardOpenFor(db, user.id, slug)) && (await allLessonsPassed(db, user.id, slug));
    if (!ready) {
      target = routes.standard(slug);
    } else {
      const test = (await getOpenTest(db, user.id, slug)) ?? (await createTest(db, user.id, slug));
      target = routes.standardTest(slug, test.id);
    }
  } catch (error) {
    console.error("[standard-test] start failed", { slug, error });
    redirect(`${routes.standardTest(slug)}?error=start`);
  }
  revalidatePath(routes.standardTest(slug));
  revalidatePath(routes.standard(slug));
  redirect(target);
}

export type SubmitState = { message: string } | undefined;

/** Grades the test on the server, saves it, and opens the results. */
export async function submitStandardTest(attemptId: string, answers: number[]): Promise<SubmitState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const db = createAdminClient();
  if (!db) return { message: MISSING_SECRET_MESSAGE };
  if (!Array.isArray(answers) || answers.length > 200) {
    return { message: "Please answer every question before submitting." };
  }

  let path: string;
  try {
    const test = await getTest(db, user.id, String(attemptId));
    if (!test) return { message: "This test could not be found. Please start it again." };
    const result = await gradeTest(db, user.id, test, answers.map(Number));
    if (!result.ok) return { message: result.message };
    path = routes.standardTestResults(test.standard, test.id);
    revalidatePath(routes.standardTest(test.standard));
    // Completed: the next standard opens, and Learn, Home, Progress and Profile change.
    for (const s of getStandards()) revalidatePath(routes.standard(s.slug), "layout");
    revalidatePath("/learn");
    revalidatePath("/progress");
    revalidatePath("/profile", "layout");
    revalidatePath(certificateRoutes.mine);
    revalidatePath("/practice", "layout");
    revalidatePath("/");
  } catch (error) {
    console.error("[standard-test] submit failed", { attemptId, error });
    return { message: "Something went wrong while grading. Please try again." };
  }
  redirect(path);
}
