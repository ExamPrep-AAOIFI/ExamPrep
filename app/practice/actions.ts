"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth/profile";
import { getLessons, getStandard } from "@/lib/content/load";
import { createPracticeAttempt, getPracticeAttempt, gradePractice, passedLessons } from "@/lib/practice/quiz";
import { findTerm, gradeReviewQuestion, parseReviewKey, rateTerm, type ReviewFeedback } from "@/lib/practice/review";
import { practiceRoutes } from "@/lib/practice/routes";
import {
  CARD_RATINGS,
  PRACTICE_DIFFICULTIES,
  PRACTICE_SIZES,
  type CardRating,
  type PracticeDifficulty,
  type PracticeSize,
} from "@/lib/practice/settings";
import { createAdminClient, MISSING_SECRET_MESSAGE } from "@/lib/supabase/admin";

/*
 * Practice: the daily review, flashcards and practice quizzes. Each one
 * checks who the user is, then writes with the admin client, scoped to
 * that user (students can only read these tables). Practice never changes
 * lesson progress.
 */

function revalidatePractice() {
  revalidatePath("/practice", "layout");
}

// ---- Daily review ------------------------------------------------------------

export type ReviewAnswerResult = { ok: true; feedback: ReviewFeedback } | { ok: false; message: string };

/** Grades one daily-review question on the server. */
export async function answerReviewQuestion(key: string, display: number): Promise<ReviewAnswerResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "Please log in again." };
  const db = createAdminClient();
  if (!db) return { ok: false, message: MISSING_SECRET_MESSAGE };
  const parsed = parseReviewKey(String(key));
  if (!parsed || parsed.kind !== "question") return { ok: false, message: "This question could not be found." };
  try {
    const result = await gradeReviewQuestion(db, user.id, parsed.standard, parsed.id, Number(display));
    if (result.ok) revalidatePractice();
    return result;
  } catch (error) {
    console.error("[review] grade failed", { error });
    return { ok: false, message: "Your answer could not be saved. Please try again." };
  }
}

/** Again / Good / Easy on a flashcard (in the daily review or Flashcards). */
export async function rateCard(key: string, rating: CardRating): Promise<{ ok: boolean; message?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "Please log in again." };
  const db = createAdminClient();
  if (!db) return { ok: false, message: MISSING_SECRET_MESSAGE };
  const parsed = parseReviewKey(String(key));
  if (!parsed || parsed.kind !== "term" || !CARD_RATINGS.includes(rating) || !findTerm(parsed.standard, parsed.id)) {
    return { ok: false, message: "This card could not be saved." };
  }
  try {
    await rateTerm(db, user.id, parsed.standard, parsed.id, rating);
    revalidatePractice();
    return { ok: true };
  } catch (error) {
    console.error("[review] rate failed", { error });
    return { ok: false, message: "Your rating could not be saved. Please try again." };
  }
}

// ---- Practice quiz -----------------------------------------------------------

export type PracticeFormState = { error?: string };

/** Starts a practice quiz from the setup form, then opens it. */
export async function startPractice(_prev: PracticeFormState, formData: FormData): Promise<PracticeFormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const db = createAdminClient();
  if (!db) return { error: MISSING_SECRET_MESSAGE };

  const slug = String(formData.get("standard") ?? "");
  const difficulty = String(formData.get("difficulty") ?? "mixed") as PracticeDifficulty;
  const size = Number(formData.get("size")) as PracticeSize;
  const lessons = [...new Set(formData.getAll("lessons").map(Number))].filter(Number.isInteger).sort((a, b) => a - b);
  if (!getStandard(slug)) return { error: "Please choose a standard." };
  if (!PRACTICE_DIFFICULTIES.includes(difficulty)) return { error: "Please choose a difficulty." };
  if (!PRACTICE_SIZES.includes(size)) return { error: "Please choose 10, 15 or 20 questions." };
  if (lessons.length === 0) return { error: "Please choose at least one lesson." };
  if (lessons.some((n) => n < 1 || n > getLessons(slug).length)) return { error: "Please choose lessons from the list." };
  // "Practise this" (Progress → Weak areas): only one part of a lesson.
  const section = String(formData.get("section") ?? "");
  if (section && !/^[a-z0-9-]{1,120}$/.test(section)) return { error: "Please choose lessons from the list." };

  let target: string;
  try {
    const passed = new Set(await passedLessons(db, user.id, slug));
    if (lessons.some((n) => !passed.has(n))) return { error: "You can practise only lessons you have passed." };
    const attempt = await createPracticeAttempt(
      db,
      user.id,
      slug,
      lessons,
      difficulty,
      size,
      section ? (q) => q.sectionHeading === section : undefined,
    );
    if (!attempt) return { error: "There are no questions for that choice. Try Mixed, or more lessons." };
    target = practiceRoutes.quiz(attempt.id);
  } catch (error) {
    console.error("[practice] start failed", { error });
    return { error: "The practice quiz could not be started. Please try again." };
  }
  revalidatePractice();
  redirect(target);
}

export type SubmitState = { message: string } | undefined;

/** Grades a practice quiz on the server and opens its results. */
export async function submitPractice(attemptId: string, answers: number[]): Promise<SubmitState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const db = createAdminClient();
  if (!db) return { message: MISSING_SECRET_MESSAGE };
  if (!Array.isArray(answers) || answers.length > 100) return { message: "Please answer every question before submitting." };

  try {
    const attempt = await getPracticeAttempt(db, user.id, String(attemptId));
    if (!attempt) return { message: "This practice quiz could not be found. Please start a new one." };
    const result = await gradePractice(db, user.id, attempt, answers.map(Number));
    if (!result.ok) return { message: result.message };
  } catch (error) {
    console.error("[practice] submit failed", { attemptId, error });
    return { message: "Something went wrong while grading. Please try again." };
  }
  revalidatePractice();
  redirect(practiceRoutes.results(String(attemptId)));
}
