import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { addToReview } from "@/lib/practice/review";

import { drawAttempt } from "./draw";
import { computeStatuses, type ProgressRow } from "./progress";
import { standardOpenFor } from "./standard-access";
import { getQuestions, type Question } from "./questions";
import { PASS_MARK } from "./settings";
import type { QuizQuestionView } from "./types";

/*
 * Quiz attempts: drawing, showing and grading, all on the server. Every
 * function takes the admin client (lib/supabase/admin.ts) and the id of a
 * user the caller has already checked with getCurrentUser(); every query is
 * scoped to that user.
 */

export type AttemptRow = {
  id: string;
  user_id: string;
  standard: string;
  lesson: number;
  question_ids: string[];
  option_order: number[][];
  answers: (number | boolean | null)[] | null;
  score: number | string | null;
  passed: boolean | null;
  started_at: string;
  submitted_at: string | null;
};

export const ATTEMPT_COLUMNS =
  "id, user_id, standard, lesson, question_ids, option_order, answers, score, passed, started_at, submitted_at";

export async function readProgressRows(
  db: SupabaseClient,
  userId: string,
  slug: string,
): Promise<ProgressRow[]> {
  const { data, error } = await db
    .from("lesson_progress")
    .select("lesson, status, best_score")
    .eq("user_id", userId)
    .eq("standard", slug);
  if (error) throw new Error(`Could not read lesson progress: ${error.message}`);
  return (data ?? []) as ProgressRow[];
}

/** Whether the lesson's quiz is open to this user (not Locked). */
export async function isLessonUnlocked(
  db: SupabaseClient,
  userId: string,
  slug: string,
  position: number,
  total: number,
): Promise<boolean> {
  const [rows, open] = await Promise.all([
    readProgressRows(db, userId, slug),
    standardOpenFor(db, userId, slug),
  ]);
  return computeStatuses(total, rows, open)[position - 1]?.status !== "locked";
}

/** The user's latest unsubmitted attempt for a lesson, if any. */
export async function getOpenAttempt(
  db: SupabaseClient,
  userId: string,
  slug: string,
  position: number,
): Promise<AttemptRow | null> {
  const { data, error } = await db
    .from("quiz_attempts")
    .select(ATTEMPT_COLUMNS)
    .eq("user_id", userId)
    .eq("standard", slug)
    .eq("lesson", position)
    .is("submitted_at", null)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Could not read quiz attempts: ${error.message}`);
  return data as AttemptRow | null;
}

export async function getAttempt(
  db: SupabaseClient,
  userId: string,
  attemptId: string,
): Promise<AttemptRow | null> {
  if (!/^[0-9a-f-]{36}$/i.test(attemptId)) return null;
  const { data, error } = await db
    .from("quiz_attempts")
    .select(ATTEMPT_COLUMNS)
    .eq("id", attemptId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(`Could not read the quiz attempt: ${error.message}`);
  return data as AttemptRow | null;
}

/**
 * Draws a new attempt (avoiding the previous attempt's questions where the
 * pool allows), saves it, and marks the lesson In progress if it isn't
 * passed yet.
 */
export async function createAttempt(
  db: SupabaseClient,
  userId: string,
  slug: string,
  position: number,
): Promise<AttemptRow> {
  const pool = getQuestions(slug, position);
  if (pool.length === 0) throw new Error("This lesson has no quiz questions yet.");

  const { data: previous } = await db
    .from("quiz_attempts")
    .select("question_ids")
    .eq("user_id", userId)
    .eq("standard", slug)
    .eq("lesson", position)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const drawn = drawAttempt(pool, (previous?.question_ids as string[] | undefined) ?? []);

  const { data, error } = await db
    .from("quiz_attempts")
    .insert({
      user_id: userId,
      standard: slug,
      lesson: position,
      question_ids: drawn.questionIds,
      option_order: drawn.optionOrder,
    })
    .select(ATTEMPT_COLUMNS)
    .single();
  if (error || !data) throw new Error(`Could not start the quiz: ${error?.message}`);

  // Only adds a row if there is none, so a passed lesson stays passed.
  await db
    .from("lesson_progress")
    .upsert(
      { user_id: userId, standard: slug, lesson: position, status: "in_progress" },
      { onConflict: "user_id,standard,lesson", ignoreDuplicates: true },
    );

  return data as AttemptRow;
}

/** The attempt's questions as the browser may see them before submitting. */
export function toQuestionViews(attempt: AttemptRow): QuizQuestionView[] {
  const pool = new Map(getQuestions(attempt.standard, attempt.lesson).map((q) => [q.id, q]));
  return attempt.question_ids.flatMap((id, i): QuizQuestionView[] => {
    const q = pool.get(id);
    return q ? [toView({ q, order: attempt.option_order[i] ?? [] })] : [];
  });
}

/** Questions of an attempt that still exist in the pool, with their display order. */
function attemptQuestions(attempt: AttemptRow) {
  const pool = new Map(getQuestions(attempt.standard, attempt.lesson).map((q) => [q.id, q]));
  return attempt.question_ids.flatMap((id, i) => {
    const q = pool.get(id);
    return q ? [{ q, order: attempt.option_order[i] ?? [] }] : [];
  });
}

export type GradeResult =
  | { ok: true; score: number; passed: boolean }
  | { ok: false; message: string };

/**
 * Grades `displayAnswers` (the option index the student picked on screen,
 * per question) and saves the result and the lesson's progress.
 */
export async function gradeAndSave(
  db: SupabaseClient,
  userId: string,
  attempt: AttemptRow,
  displayAnswers: number[],
): Promise<GradeResult> {
  const items = attemptQuestions(attempt);
  if (items.length === 0) return { ok: false, message: "This quiz has no questions." };
  if (
    displayAnswers.length !== items.length ||
    displayAnswers.some((a, i) => !Number.isInteger(a) || a < 0 || a >= optionCount(items[i]))
  ) {
    return { ok: false, message: "Please answer every question before submitting." };
  }

  const graded = items.map((item, i) => gradeOne(item, displayAnswers[i]));
  const stored = graded.map((g) => g.stored);
  const correct = graded.filter((g) => g.correct).length;

  const score = correct / items.length;
  const passed = score >= PASS_MARK;
  const now = new Date().toISOString();

  // Only an unsubmitted attempt can be graded, once.
  const { data: updated, error } = await db
    .from("quiz_attempts")
    .update({ answers: stored, score, passed, submitted_at: now })
    .eq("id", attempt.id)
    .eq("user_id", userId)
    .is("submitted_at", null)
    .select("id");
  if (error) return { ok: false, message: "Your answers could not be saved. Please try again." };
  if (!updated || updated.length === 0) {
    return { ok: false, message: "This quiz was already submitted." };
  }

  const { data: existing } = await db
    .from("lesson_progress")
    .select("status, best_score, passed_at")
    .eq("user_id", userId)
    .eq("standard", attempt.standard)
    .eq("lesson", attempt.lesson)
    .maybeSingle();

  const wasPassed = existing?.status === "passed";
  const best = Math.max(score, existing?.best_score == null ? 0 : Number(existing.best_score));
  const { error: progressError } = await db.from("lesson_progress").upsert(
    {
      user_id: userId,
      standard: attempt.standard,
      lesson: attempt.lesson,
      status: wasPassed || passed ? "passed" : "in_progress",
      best_score: best,
      passed_at: existing?.passed_at ?? (passed ? now : null),
      updated_at: now,
    },
    { onConflict: "user_id,standard,lesson" },
  );
  if (progressError) {
    return { ok: false, message: "Your score was saved, but your progress could not be updated." };
  }

  // Every wrong answer goes into the student's review schedule (box 1).
  await addToReview(
    db,
    userId,
    attempt.standard,
    items.flatMap(({ q }, i) => (graded[i].correct ? [] : [{ lesson: attempt.lesson, id: q.id }])),
  );

  return { ok: true, score, passed };
}

/** A question as shown: the question and its option display order. */
export type ShownQuestion = { q: Question; order: number[] };

export function optionCount({ q, order }: ShownQuestion) {
  return q.type === "true_false" ? 2 : order.length;
}

/**
 * Grades one answer: `display` is the option index the student picked on
 * screen. Returns what to store (the original option index, or true/false,
 * as in quiz_attempts.answers) and whether it is correct.
 */
export function gradeOne({ q, order }: ShownQuestion, display: number): { stored: number | boolean; correct: boolean } {
  if (q.type === "true_false") {
    const chosen = display === 0; // "True" is shown first
    return { stored: chosen, correct: chosen === q.answer };
  }
  const original = order[display];
  return { stored: original, correct: q.options[original]?.correct === true };
}

/** The browser's view of a shown question: prompt and option texts only. */
export function toView({ q, order }: ShownQuestion): QuizQuestionView {
  return {
    type: q.type,
    prompt: q.prompt,
    options: q.type === "true_false" ? ["True", "False"] : order.map((o) => q.options[o]?.text ?? ""),
  };
}

// ---- Results ------------------------------------------------------------------

export type ResultItem = {
  /** The question's id (for "Report a problem"; shown only after answering). */
  id: string;
  prompt: string;
  type: Question["type"];
  difficulty: Question["difficulty"];
  clause: string;
  explanation: string;
  sectionHeading?: string;
  /** Option texts in the order they were shown. */
  options: string[];
  chosen: number | null;
  correctIndex: number;
  isCorrect: boolean;
  /** Why the chosen option is right or wrong (not for true/false). */
  chosenWhy?: string;
  /** Why the correct option is right, when the student chose another. */
  correctWhy?: string;
};

/** A submitted attempt, question by question, in the order shown. */
export function buildResults(attempt: AttemptRow): ResultItem[] {
  const answers = attempt.answers ?? [];
  return attemptQuestions(attempt).map((item, i) => resultItem(item, answers[i]));
}

/** One graded question for a results screen, from the stored answer. */
export function resultItem({ q, order }: ShownQuestion, answer: number | boolean | null | undefined): ResultItem {
  if (q.type === "true_false") {
    const chosen = typeof answer === "boolean" ? (answer ? 0 : 1) : null;
    const correctIndex = q.answer ? 0 : 1;
    return {
      id: q.id,
      prompt: q.prompt,
      type: q.type,
      difficulty: q.difficulty,
      clause: q.clause,
      explanation: q.explanation,
      sectionHeading: q.sectionHeading,
      options: ["True", "False"],
      chosen,
      correctIndex,
      isCorrect: chosen === correctIndex,
    };
  }
  const options = order.map((o) => q.options[o]?.text ?? "");
  const chosen = typeof answer === "number" ? order.indexOf(answer) : -1;
  const correctIndex = order.findIndex((o) => q.options[o]?.correct);
  const isCorrect = chosen >= 0 && chosen === correctIndex;
  return {
    id: q.id,
    prompt: q.prompt,
    type: q.type,
    difficulty: q.difficulty,
    clause: q.clause,
    explanation: q.explanation,
    sectionHeading: q.sectionHeading,
    options,
    chosen: chosen >= 0 ? chosen : null,
    correctIndex,
    isCorrect,
    chosenWhy: chosen >= 0 ? q.options[order[chosen]]?.why : undefined,
    correctWhy: isCorrect ? undefined : q.options[order[correctIndex]]?.why,
  };
}
