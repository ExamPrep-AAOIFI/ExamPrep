import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { todayIn } from "@/lib/profile/dates";
import type { QuizQuestionView } from "@/lib/learning/types";

import {
  correctDisplay,
  drawChallenge,
  drawDaily,
  grade,
  passedLessonKeys,
  resultOf,
  viewOf,
  type ChallengeResultItem,
  type QuestionRef,
} from "./pool";
import {
  CHALLENGE_TIME_ZONE,
  DAILY_POINTS_PER_CORRECT,
  DAILY_QUESTIONS,
  LIVE_GRACE_MS,
  SPEED_POINTS_PER_CORRECT,
  SPEED_POOL_SIZE,
  isSpeedRoundLength,
  SPEED_ROUND_SECONDS,
} from "./settings";

/*
 * Solo challenges, from lessons the student passed: the daily challenge
 * (the same questions for everyone with those lessons, once per
 * Malaysia-time day) and the speed round (as many as you can in
 * SPEED_ROUND_SECONDS, personal best). One question at a time; each answer is graded on
 * the server, then its feedback is returned. The admin client is used only
 * after the caller checked the user; every query is scoped to that user.
 */

type Db = SupabaseClient;
export type RunKind = "daily" | "speed";

export type RunRow = {
  id: string;
  user_id: string;
  kind: RunKind;
  day: string | null;
  questions: QuestionRef[];
  started_at: string;
  deadline_at: string | null;
  submitted_at: string | null;
  answered: number;
  correct: number;
  points: number;
};

const COLUMNS = "id, user_id, kind, day, questions, started_at, deadline_at, submitted_at, answered, correct, points";

export const NEED_A_PASSED_LESSON = "Pass Lesson 1 of a standard first: challenges use the lessons you have passed.";

/** Does the user have at least one passed lesson to play with? */
export async function hasPassedLesson(db: Db, userId: string): Promise<boolean> {
  return ((await passedLessonKeys(db, [userId])).get(userId)?.size ?? 0) > 0;
}

export function challengeDay(now = new Date()): string {
  return todayIn(CHALLENGE_TIME_ZONE, now);
}

export async function getRun(db: Db, userId: string, id: string): Promise<RunRow | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data, error } = await db.from("challenge_runs").select(COLUMNS).eq("id", id).eq("user_id", userId).maybeSingle();
  if (error) throw new Error(`Could not read the challenge: ${error.message}`);
  return data as RunRow | null;
}

export async function getTodayRun(db: Db, userId: string, day = challengeDay()): Promise<RunRow | null> {
  const { data, error } = await db
    .from("challenge_runs")
    .select(COLUMNS)
    .eq("user_id", userId)
    .eq("kind", "daily")
    .eq("day", day)
    .maybeSingle();
  if (error) throw new Error(`Could not read today's challenge: ${error.message}`);
  return data as RunRow | null;
}

export async function listRuns(db: Db, userId: string, limit: number): Promise<RunRow[]> {
  const { data, error } = await db
    .from("challenge_runs")
    .select(COLUMNS)
    .eq("user_id", userId)
    .not("submitted_at", "is", null)
    .order("started_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`Could not read your challenges: ${error.message}`);
  return (data ?? []) as RunRow[];
}

/** A speed round's length in seconds (60 for anything unexpected). */
export function runSeconds(run: Pick<RunRow, "started_at" | "deadline_at">): number {
  if (!run.deadline_at) return SPEED_ROUND_SECONDS;
  const s = Math.round((new Date(run.deadline_at).getTime() - new Date(run.started_at).getTime()) / 1000);
  return s > 0 ? s : SPEED_ROUND_SECONDS;
}

/** The best speed round, of one length when `seconds` is given. */
export async function bestSpeed(db: Db, userId: string, seconds?: number): Promise<RunRow | null> {
  const { data } = await db
    .from("challenge_runs")
    .select(COLUMNS)
    .eq("user_id", userId)
    .eq("kind", "speed")
    .not("submitted_at", "is", null)
    .order("points", { ascending: false })
    .limit(100);
  const runs = (data ?? []) as RunRow[];
  return (seconds ? runs.find((r) => runSeconds(r) === seconds) : runs[0]) ?? null;
}

export function isOver(run: RunRow, now = Date.now()): boolean {
  return (
    run.submitted_at != null ||
    run.answered >= run.questions.length ||
    (run.deadline_at != null && now > new Date(run.deadline_at).getTime() + LIVE_GRACE_MS)
  );
}

/** Closes a run whose time ran out (or that has no questions left). */
export async function settleRun(db: Db, userId: string, run: RunRow): Promise<RunRow> {
  if (run.submitted_at || !isOver(run)) return run;
  const end =
    run.deadline_at && Date.now() > new Date(run.deadline_at).getTime() ? run.deadline_at : new Date().toISOString();
  const { data } = await db
    .from("challenge_runs")
    .update({ submitted_at: end })
    .eq("id", run.id)
    .eq("user_id", userId)
    .is("submitted_at", null)
    .select(COLUMNS)
    .maybeSingle();
  return (data as RunRow | null) ?? { ...run, submitted_at: end };
}

export async function startRun(
  db: Db,
  userId: string,
  kind: RunKind,
  seconds: number = SPEED_ROUND_SECONDS,
): Promise<{ ok: true; run: RunRow } | { ok: false; message: string }> {
  const length = isSpeedRoundLength(seconds) ? seconds : SPEED_ROUND_SECONDS;
  const day = challengeDay();
  if (kind === "daily") {
    const existing = await getTodayRun(db, userId, day);
    if (existing) return { ok: true, run: existing };
  }
  const passed = (await passedLessonKeys(db, [userId])).get(userId) ?? new Set<string>();
  if (passed.size === 0) return { ok: false, message: NEED_A_PASSED_LESSON };
  // The daily draw depends only on the day and the lessons passed.
  const questions = kind === "daily" ? drawDaily(day, passed, DAILY_QUESTIONS) : drawChallenge(SPEED_POOL_SIZE, passed);
  if (questions.length === 0) return { ok: false, message: NEED_A_PASSED_LESSON };
  const now = new Date();
  const { data, error } = await db
    .from("challenge_runs")
    .insert({
      user_id: userId,
      kind,
      day: kind === "daily" ? day : null,
      questions,
      started_at: now.toISOString(),
      deadline_at: kind === "speed" ? new Date(now.getTime() + length * 1000).toISOString() : null,
    })
    .select(COLUMNS)
    .single();
  if (error || !data) {
    // A double tap on the daily challenge: the unique index kept one.
    if (error?.code === "23505" && kind === "daily") {
      const existing = await getTodayRun(db, userId, day);
      if (existing) return { ok: true, run: existing };
    }
    console.error("[challenge] start failed", { code: error?.code, message: error?.message });
    return { ok: false, message: "The challenge could not be started. Please try again." };
  }
  return { ok: true, run: data as RunRow };
}

export type RunFeedback = {
  ok: true;
  correct: boolean;
  correctIndex: number | null;
  points: number;
  /** Daily challenge only: why. */
  explanation?: string;
  clause?: string;
  totals: { answered: number; correct: number; points: number };
  /** The next question, or null when the run is over. */
  next: { position: number; question: QuizQuestionView } | null;
};

export type RunAnswerResult = RunFeedback | { ok: false; message: string; ended?: boolean };

/** Grades the answer to the current question (`position` must be the next one). */
export async function answerRun(
  db: Db,
  userId: string,
  run: RunRow,
  position: number,
  display: number,
): Promise<RunAnswerResult> {
  if (isOver(run)) {
    await settleRun(db, userId, run);
    return { ok: false, message: run.kind === "speed" ? "Time is up." : "This challenge is finished.", ended: true };
  }
  if (position !== run.answered) return { ok: false, message: "That question has already been answered." };
  const ref = run.questions[position];
  const graded = ref ? grade(ref, display) : null;
  if (!ref || !graded) return { ok: false, message: "That option isn't valid." };
  const points = graded.correct ? (run.kind === "daily" ? DAILY_POINTS_PER_CORRECT : SPEED_POINTS_PER_CORRECT) : 0;

  const { error } = await db.from("challenge_answers").insert({
    run_id: run.id,
    user_id: userId,
    position,
    answer: graded.stored,
    correct: graded.correct,
    points,
  });
  if (error) {
    if (error.code === "23505") return { ok: false, message: "That question has already been answered." };
    console.error("[challenge] answer failed", { code: error.code, message: error.message });
    return { ok: false, message: "Your answer wasn't saved. Please try again." };
  }
  const totals = {
    answered: run.answered + 1,
    correct: run.correct + (graded.correct ? 1 : 0),
    points: run.points + points,
  };
  const done = totals.answered >= run.questions.length;
  const { error: updateError } = await db
    .from("challenge_runs")
    .update({ ...totals, ...(done ? { submitted_at: new Date().toISOString() } : {}) })
    .eq("id", run.id)
    .eq("user_id", userId)
    .eq("answered", run.answered);
  if (updateError) console.error("[challenge] totals failed", { code: updateError.code, message: updateError.message });

  const result = resultOf(ref, graded.stored);
  return {
    ok: true,
    correct: graded.correct,
    correctIndex: correctDisplay(ref),
    points,
    ...(run.kind === "daily" && result ? { explanation: result.explanation, clause: result.clause } : {}),
    totals,
    next: done ? null : { position: totals.answered, question: viewOf(run.questions[totals.answered]) },
  };
}

/** The answered questions, for the results screen (unanswered speed questions are left out). */
export async function runResults(db: Db, userId: string, run: RunRow): Promise<ChallengeResultItem[]> {
  const { data, error } = await db
    .from("challenge_answers")
    .select("position, answer")
    .eq("run_id", run.id)
    .eq("user_id", userId)
    .order("position");
  if (error) throw new Error(`Could not read your answers: ${error.message}`);
  const items: ChallengeResultItem[] = [];
  for (const row of data ?? []) {
    const item = resultOf(run.questions[row.position], row.answer as number | boolean | null);
    if (item) items.push(item);
  }
  // The daily challenge shows every question, answered or not.
  if (run.kind === "daily") {
    for (let i = items.length; i < run.questions.length; i++) {
      const item = resultOf(run.questions[i], null);
      if (item) items.push(item);
    }
  }
  return items;
}
