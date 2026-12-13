import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { getLessons } from "@/lib/content/load";
import {
  gradeOne,
  optionCount,
  readProgressRows,
  resultItem,
  toView,
  type ResultItem,
  type ShownQuestion,
} from "@/lib/learning/attempts";
import { drawPractice } from "@/lib/learning/draw";
import { getQuestions, type Question } from "@/lib/learning/questions";
import type { QuizQuestionView } from "@/lib/learning/types";

import { addToReview } from "./review";
import type { PracticeDifficulty } from "./settings";

/*
 * Practice quizzes: drawn and graded on the server like lesson quizzes,
 * but stored in practice_attempts and never touching lesson_progress.
 * Every function takes the admin client and a user already checked with
 * getCurrentUser(); every query is scoped to that user.
 */

type Db = SupabaseClient;

export type PracticeAttemptRow = {
  id: string;
  user_id: string;
  standard: string;
  lessons: number[];
  question_lessons: number[];
  difficulty: PracticeDifficulty;
  question_ids: string[];
  option_order: number[][];
  answers: (number | boolean | null)[] | null;
  score: number | string | null;
  started_at: string;
  submitted_at: string | null;
};

export const PRACTICE_COLUMNS =
  "id, user_id, standard, lessons, question_lessons, difficulty, question_ids, option_order, answers, score, started_at, submitted_at";

/** Lessons of a standard the student has passed (and students may see). */
export async function passedLessons(db: Db, userId: string, slug: string): Promise<number[]> {
  const visible = getLessons(slug).length;
  const rows = await readProgressRows(db, userId, slug);
  return rows
    .filter((r) => r.status === "passed" && r.lesson <= visible)
    .map((r) => Number(r.lesson))
    .sort((a, b) => a - b);
}

/** Questions of these lessons, each with its lesson, optionally narrowed. */
export function practicePool(
  slug: string,
  lessons: number[],
  only?: (q: Question) => boolean,
): { q: Question; lesson: number }[] {
  return lessons.flatMap((lesson) =>
    getQuestions(slug, lesson)
      .filter((q) => !only || only(q))
      .map((q) => ({ q, lesson })),
  );
}

export async function createPracticeAttempt(
  db: Db,
  userId: string,
  slug: string,
  lessons: number[],
  difficulty: PracticeDifficulty,
  size: number,
  only?: (q: Question) => boolean,
): Promise<PracticeAttemptRow | null> {
  const pool = practicePool(slug, lessons, only);
  if (pool.length === 0) return null;
  const lessonOf = new Map(pool.map((p) => [p.q.id, p.lesson]));

  // Avoid the questions of the last practice quiz where the pool allows.
  const { data: previous } = await db
    .from("practice_attempts")
    .select("question_ids")
    .eq("user_id", userId)
    .eq("standard", slug)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const drawn = drawPractice(
    pool.map((p) => p.q),
    size,
    difficulty,
    (previous?.question_ids as string[] | undefined) ?? [],
  );
  if (drawn.questionIds.length === 0) return null;

  const { data, error } = await db
    .from("practice_attempts")
    .insert({
      user_id: userId,
      standard: slug,
      lessons,
      question_lessons: drawn.questionIds.map((id) => lessonOf.get(id)!),
      difficulty,
      question_ids: drawn.questionIds,
      option_order: drawn.optionOrder,
    })
    .select(PRACTICE_COLUMNS)
    .single();
  if (error || !data) throw new Error(`Could not start the practice quiz: ${error?.message}`);
  return data as PracticeAttemptRow;
}

export async function getPracticeAttempt(db: Db, userId: string, id: string): Promise<PracticeAttemptRow | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data, error } = await db
    .from("practice_attempts")
    .select(PRACTICE_COLUMNS)
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(`Could not read the practice quiz: ${error.message}`);
  return data as PracticeAttemptRow | null;
}

/** The attempt's questions that still exist, with their lesson and order. */
function shown(attempt: PracticeAttemptRow): (ShownQuestion & { lesson: number })[] {
  return attempt.question_ids.flatMap((id, i) => {
    const lesson = Number(attempt.question_lessons[i]);
    const q = getQuestions(attempt.standard, lesson).find((x) => x.id === id);
    return q ? [{ q, order: attempt.option_order[i] ?? [], lesson }] : [];
  });
}

export function practiceViews(attempt: PracticeAttemptRow): QuizQuestionView[] {
  return shown(attempt).map(toView);
}

export async function gradePractice(
  db: Db,
  userId: string,
  attempt: PracticeAttemptRow,
  displayAnswers: number[],
): Promise<{ ok: true; score: number } | { ok: false; message: string }> {
  const items = shown(attempt);
  if (items.length === 0) return { ok: false, message: "This practice quiz has no questions." };
  if (
    displayAnswers.length !== items.length ||
    displayAnswers.some((a, i) => !Number.isInteger(a) || a < 0 || a >= optionCount(items[i]))
  ) {
    return { ok: false, message: "Please answer every question before submitting." };
  }
  const graded = items.map((item, i) => gradeOne(item, displayAnswers[i]));
  const score = graded.filter((g) => g.correct).length / items.length;

  const { data, error } = await db
    .from("practice_attempts")
    .update({ answers: graded.map((g) => g.stored), score, submitted_at: new Date().toISOString() })
    .eq("id", attempt.id)
    .eq("user_id", userId)
    .is("submitted_at", null)
    .select("id");
  if (error) return { ok: false, message: "Your answers could not be saved. Please try again." };
  if (!data?.length) return { ok: false, message: "This practice quiz was already submitted." };

  await addToReview(
    db,
    userId,
    attempt.standard,
    items.flatMap((item, i) => (graded[i].correct ? [] : [{ lesson: item.lesson, id: item.q.id }])),
  );
  return { ok: true, score };
}

export type PracticeResultItem = ResultItem & { lesson: number };

export function buildPracticeResults(attempt: PracticeAttemptRow): PracticeResultItem[] {
  const answers = attempt.answers ?? [];
  return shown(attempt).map((item, i) => ({ ...resultItem(item, answers[i]), lesson: item.lesson }));
}
