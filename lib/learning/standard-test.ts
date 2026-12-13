import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { issueCertificateIfEligible } from "@/lib/certificates/issue";
import { getLessons } from "@/lib/content/load";
import { addToReview } from "@/lib/practice/review";

import { gradeOne, optionCount, resultItem, toView, type ResultItem, type ShownQuestion } from "./attempts";
import { drawMixed, scaledMix } from "./draw";
import { getPathProgress } from "./progress";
import { getQuestions, type Question } from "./questions";
import { STANDARD_TEST_PASS_MARK, STANDARD_TEST_QUESTIONS } from "./settings";
import type { QuizQuestionView } from "./types";

/*
 * The standard test: one quiz over every lesson of a standard, opened once
 * all its published lessons are passed. Drawn from all the lessons' quiz
 * files with the lesson-quiz type mix (scaled to STANDARD_TEST_QUESTIONS)
 * and difficulty target; graded on the server like a lesson quiz. Passing
 * marks the standard Completed (standard_completions), which opens the
 * next standard and may issue the certificate. Every function takes the
 * admin client and a user id already checked with getCurrentUser().
 */

export type TestRef = { lesson: number; id: string };

export type TestRow = {
  id: string;
  user_id: string;
  standard: string;
  questions: TestRef[];
  option_order: number[][];
  answers: (number | boolean | null)[] | null;
  score: number | string | null;
  passed: boolean | null;
  started_at: string;
  submitted_at: string | null;
};

const COLUMNS = "id, user_id, standard, questions, option_order, answers, score, passed, started_at, submitted_at";

const key = (lesson: number, id: string) => `${lesson}:${id}`;

/** Every question of a standard's published lessons, keyed "lesson:id". */
function standardPool(slug: string): Map<string, { lesson: number; q: Question }> {
  const pool = new Map<string, { lesson: number; q: Question }>();
  getLessons(slug).forEach((_, i) => {
    for (const q of getQuestions(slug, i + 1)) pool.set(key(i + 1, q.id), { lesson: i + 1, q });
  });
  return pool;
}

/** Whether the test is open for the signed-in student (call inside <Suspense>). */
export async function standardTestOpen(slug: string) {
  const progress = await getPathProgress(slug);
  const total = progress.lessons.length;
  return {
    progress,
    open: Boolean(progress.user) && total > 0 && progress.passed === total,
  };
}

/** The same check for Server Functions, from the lesson rows. */
export async function allLessonsPassed(db: SupabaseClient, userId: string, slug: string) {
  const total = getLessons(slug).length;
  if (total === 0) return false;
  const { data, error } = await db
    .from("lesson_progress")
    .select("lesson")
    .eq("user_id", userId)
    .eq("standard", slug)
    .eq("status", "passed");
  if (error) throw new Error(`Could not read lesson progress: ${error.message}`);
  const passed = new Set((data ?? []).map((r) => Number(r.lesson)));
  return getLessons(slug).every((_, i) => passed.has(i + 1));
}

export async function getOpenTest(db: SupabaseClient, userId: string, slug: string): Promise<TestRow | null> {
  const { data, error } = await db
    .from("standard_test_attempts")
    .select(COLUMNS)
    .eq("user_id", userId)
    .eq("standard", slug)
    .is("submitted_at", null)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Could not read standard tests: ${error.message}`);
  return data as TestRow | null;
}

export async function getTest(db: SupabaseClient, userId: string, id: string): Promise<TestRow | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data, error } = await db
    .from("standard_test_attempts")
    .select(COLUMNS)
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(`Could not read the standard test: ${error.message}`);
  return data as TestRow | null;
}

/** The student's past attempts at a standard's test, newest first. */
export async function listTests(db: SupabaseClient, userId: string, slug: string): Promise<TestRow[]> {
  const { data, error } = await db
    .from("standard_test_attempts")
    .select(COLUMNS)
    .eq("user_id", userId)
    .eq("standard", slug)
    .not("submitted_at", "is", null)
    .order("started_at", { ascending: false })
    .limit(10);
  if (error) throw new Error(`Could not read standard tests: ${error.message}`);
  return (data ?? []) as TestRow[];
}

/** Draws and saves a new test, avoiding the previous attempt's questions where the pool allows. */
export async function createTest(db: SupabaseClient, userId: string, slug: string): Promise<TestRow> {
  const pool = standardPool(slug);
  if (pool.size === 0) throw new Error("This standard has no quiz questions yet.");

  const { data: previous } = await db
    .from("standard_test_attempts")
    .select("questions")
    .eq("user_id", userId)
    .eq("standard", slug)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const previousKeys = ((previous?.questions as TestRef[] | undefined) ?? []).map((r) => key(r.lesson, r.id));

  // drawMixed works on ids, so give each question its "lesson:id" key.
  const keyed = [...pool.entries()].map(([k, { q }]) => ({ ...q, id: k }));
  const drawn = drawMixed(keyed, scaledMix(STANDARD_TEST_QUESTIONS), previousKeys, true);
  const questions: TestRef[] = drawn.questionIds.map((k) => {
    const entry = pool.get(k)!;
    return { lesson: entry.lesson, id: entry.q.id };
  });

  const { data, error } = await db
    .from("standard_test_attempts")
    .insert({ user_id: userId, standard: slug, questions, option_order: drawn.optionOrder })
    .select(COLUMNS)
    .single();
  if (error || !data) throw new Error(`Could not start the standard test: ${error?.message}`);
  return data as TestRow;
}

/** The test's questions that still exist, with their lesson and display order. */
function testQuestions(test: TestRow): (ShownQuestion & { lesson: number })[] {
  const pool = standardPool(test.standard);
  return test.questions.flatMap((ref, i) => {
    const entry = pool.get(key(ref.lesson, ref.id));
    return entry ? [{ q: entry.q, order: test.option_order[i] ?? [], lesson: ref.lesson }] : [];
  });
}

/** What the browser may see before submitting: prompts and option texts. */
export function testViews(test: TestRow): QuizQuestionView[] {
  return testQuestions(test).map(toView);
}

export type TestGrade =
  | { ok: true; score: number; passed: boolean; certificateId: string | null }
  | { ok: false; message: string };

/** Grades once; on a pass, records the completion (keeping the best score) and tries to issue the certificate. */
export async function gradeTest(
  db: SupabaseClient,
  userId: string,
  test: TestRow,
  displayAnswers: number[],
): Promise<TestGrade> {
  const items = testQuestions(test);
  if (items.length === 0) return { ok: false, message: "This test has no questions." };
  if (
    displayAnswers.length !== items.length ||
    displayAnswers.some((a, i) => !Number.isInteger(a) || a < 0 || a >= optionCount(items[i]))
  ) {
    return { ok: false, message: "Please answer every question before submitting." };
  }

  const graded = items.map((item, i) => gradeOne(item, displayAnswers[i]));
  const correct = graded.filter((g) => g.correct).length;
  const score = correct / items.length;
  const passed = score >= STANDARD_TEST_PASS_MARK;

  const { data: updated, error } = await db
    .from("standard_test_attempts")
    .update({ answers: graded.map((g) => g.stored), score, passed, submitted_at: new Date().toISOString() })
    .eq("id", test.id)
    .eq("user_id", userId)
    .is("submitted_at", null)
    .select("id");
  if (error) return { ok: false, message: "Your answers could not be saved. Please try again." };
  if (!updated || updated.length === 0) return { ok: false, message: "This test was already submitted." };

  let certificateId: string | null = null;
  if (passed) {
    const { data: existing } = await db
      .from("standard_completions")
      .select("best_score, completed_at")
      .eq("user_id", userId)
      .eq("standard", test.standard)
      .maybeSingle();
    const { error: saveError } = await db.from("standard_completions").upsert(
      {
        user_id: userId,
        standard: test.standard,
        best_score: Math.max(score, existing ? Number(existing.best_score) : 0),
        // The first pass is the completion date.
        completed_at: existing?.completed_at ?? new Date().toISOString(),
      },
      { onConflict: "user_id,standard" },
    );
    if (saveError) {
      return { ok: false, message: "Your score was saved, but the standard could not be marked Completed." };
    }
    certificateId = await issueCertificateIfEligible(db, userId);
  }

  await addToReview(
    db,
    userId,
    test.standard,
    items.flatMap((item, i) => (graded[i].correct ? [] : [{ lesson: item.lesson, id: item.q.id }])),
  );

  return { ok: true, score, passed, certificateId };
}

export type TestResultItem = ResultItem & { lesson: number };

/** A submitted test, question by question, in the order shown. */
export function testResults(test: TestRow): TestResultItem[] {
  const answers = test.answers ?? [];
  return testQuestions(test).map((item, i) => ({ ...resultItem(item, answers[i]), lesson: item.lesson }));
}
