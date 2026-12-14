import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { getLessons, getStandard, getStandards } from "@/lib/content/load";
import { resultItem, type ResultItem } from "@/lib/learning/attempts";
import { getMockQuestions, type Question } from "@/lib/learning/questions";
import type { QuizQuestionView } from "@/lib/learning/types";
import { addToReview } from "@/lib/practice/review";

import type { ExamSettings } from "./config";
import { paperQuestions, planMock, planPaper, type MockBank, type MockPick } from "./draw";
import { MOCK_GRACE_SECONDS, MOCK_PAPERS } from "./settings";

/*
 * Mock exam attempts: drawing, saving answers as the student goes, the
 * time limit and grading, all on the server. Every function takes the
 * admin client and the id of a user the caller has checked with
 * getCurrentUser(); every query is scoped to that user. Mock attempts
 * never touch lesson_progress.
 */

type Db = SupabaseClient;

export type MockAttemptRow = {
  id: string;
  user_id: string;
  questions: MockPick[];
  question_count: number;
  mini: boolean;
  duration_minutes: number | null;
  pass_mark: number | null;
  true_false_share: number;
  /** Fixed paper number (1–MOCK_PAPERS), or null for a mixed mock. */
  paper: number | null;
  started_at: string;
  deadline_at: string | null;
  submitted_at: string | null;
  auto_submitted: boolean;
  correct: number | null;
  total: number | null;
  score: number | string | null;
  passed: boolean | null;
};

const COLUMNS =
  "id, user_id, questions, question_count, mini, duration_minutes, pass_mark, true_false_share, paper, started_at, deadline_at, submitted_at, auto_submitted, correct, total, score, passed";

export type MockAnswerRow = { position: number; answer: number | boolean | null; flagged: boolean };

/**
 * The mock banks students may be tested on: each available standard's
 * mock.yaml, keeping questions whose lesson students can see.
 */
export function mockBanks(): MockBank[] {
  return getStandards().map((s) => {
    const visible = getLessons(s.slug).length;
    return {
      standard: s.slug,
      questions: getMockQuestions(s.slug).filter((q) => q.lesson != null && q.lesson <= visible),
    };
  });
}

/** Mock 1 … Mock 10: how many questions each fixed paper holds (0 = being written). */
export function mockPapers(): { paper: number; questions: number }[] {
  const banks = mockBanks();
  return Array.from({ length: MOCK_PAPERS }, (_, i) => ({ paper: i + 1, questions: paperQuestions(banks, i + 1).length }));
}

/** Standards with mock questions, for the start screen. */
export function mockCoverage(): { slug: string; label: string; title: string; questions: number }[] {
  return mockBanks()
    .filter((b) => b.questions.length > 0)
    .map((b) => {
      const s = getStandard(b.standard)!;
      return { slug: s.slug, label: s.label, title: s.title, questions: b.questions.length };
    });
}

function findQuestion(standard: string, id: string): Question | undefined {
  return getMockQuestions(standard).find((q) => q.id === id);
}

export async function getMockAttempt(db: Db, userId: string, id: string): Promise<MockAttemptRow | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data, error } = await db.from("mock_attempts").select(COLUMNS).eq("id", id).eq("user_id", userId).maybeSingle();
  if (error) throw new Error(`Could not read the mock exam: ${error.message}`);
  return data as MockAttemptRow | null;
}

export async function getMockAnswers(db: Db, userId: string, attemptId: string): Promise<MockAnswerRow[]> {
  const { data, error } = await db
    .from("mock_answers")
    .select("position, answer, flagged")
    .eq("attempt_id", attemptId)
    .eq("user_id", userId);
  if (error) throw new Error(`Could not read your answers: ${error.message}`);
  return (data ?? []) as MockAnswerRow[];
}

/** Past attempts, newest first. */
export async function listMockAttempts(db: Db, userId: string, limit: number): Promise<MockAttemptRow[]> {
  const { data, error } = await db
    .from("mock_attempts")
    .select(COLUMNS)
    .eq("user_id", userId)
    .order("started_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`Could not read your mock exams: ${error.message}`);
  return (data ?? []) as MockAttemptRow[];
}

/** True once the deadline plus the grace period has passed (server clock). */
export function isPastDeadline(attempt: MockAttemptRow, now = Date.now()): boolean {
  return attempt.deadline_at != null && now > new Date(attempt.deadline_at).getTime() + MOCK_GRACE_SECONDS * 1000;
}

/**
 * Starts a mock exam, or returns the user's open one (a double tap, or an
 * exam left unfinished that still has time).
 */
export async function startMockAttempt(
  db: Db,
  userId: string,
  settings: ExamSettings,
  /** A fixed paper (1–MOCK_PAPERS), or null for a mixed mock. */
  paper: number | null = null,
): Promise<{ ok: true; attempt: MockAttemptRow } | { ok: false; message: string }> {
  const { data: open } = await db
    .from("mock_attempts")
    .select(COLUMNS)
    .eq("user_id", userId)
    .is("submitted_at", null)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (open) {
    const row = open as MockAttemptRow;
    if (!isPastDeadline(row)) return { ok: true, attempt: row };
    await gradeMockAttempt(db, userId, row, true);
  }

  const plan =
    paper == null
      ? planMock(mockBanks(), settings.questionCount, settings.trueFalseShare)
      : planPaper(mockBanks(), paper, settings.questionCount);
  if (plan.picks.length === 0) {
    return { ok: false, message: paper == null ? "There are no mock exam questions yet." : `Mock ${paper} is still being written.` };
  }
  const now = new Date();
  const { data, error } = await db
    .from("mock_attempts")
    .insert({
      user_id: userId,
      questions: plan.picks,
      question_count: settings.questionCount,
      mini: plan.mini,
      duration_minutes: settings.durationMinutes,
      pass_mark: settings.passMark,
      true_false_share: settings.trueFalseShare,
      paper,
      started_at: now.toISOString(),
      deadline_at: settings.durationMinutes
        ? new Date(now.getTime() + settings.durationMinutes * 60_000).toISOString()
        : null,
    })
    .select(COLUMNS)
    .single();
  if (error || !data) {
    console.error("[mock] start failed", { code: error?.code, message: error?.message });
    return { ok: false, message: "The mock exam could not be started. Please try again." };
  }
  return { ok: true, attempt: data as MockAttemptRow };
}

/** The questions as the browser may see them before the end: prompt and option texts only. */
export function mockQuestionViews(attempt: MockAttemptRow): QuizQuestionView[] {
  return attempt.questions.map((pick) => {
    const q = findQuestion(pick.standard, pick.id);
    if (!q) return { type: "mcq", prompt: "This question was removed. Choose any option.", options: ["A", "B", "C", "D"] };
    return {
      type: q.type,
      prompt: q.prompt,
      options: q.type === "true_false" ? ["True", "False"] : pick.order.map((o) => q.options[o]?.text ?? ""),
    };
  });
}

/** Display index (as on screen) → stored answer (original index, or true/false). */
function toStored(q: Question | undefined, order: number[], display: number): number | boolean | null {
  if (!q) return null;
  if (q.type === "true_false") return display === 0 ? true : display === 1 ? false : null;
  return Number.isInteger(display) && display >= 0 && display < order.length ? order[display] : null;
}

/** Stored answer → display index. */
export function toDisplay(pick: MockPick, answer: number | boolean | null): number | null {
  if (answer === null || answer === undefined) return null;
  if (typeof answer === "boolean") return answer ? 0 : 1;
  const i = pick.order.indexOf(answer);
  return i >= 0 ? i : null;
}

export type SaveResult = { ok: true } | { ok: false; message: string; ended?: boolean };

/**
 * Saves one answer (or clears it with null) and the flag, while the exam
 * is open. After the deadline plus grace, the answer is refused and the
 * exam is submitted with what was saved.
 */
export async function saveMockAnswer(
  db: Db,
  userId: string,
  attempt: MockAttemptRow,
  position: number,
  display: number | null,
  flagged: boolean,
): Promise<SaveResult> {
  if (attempt.submitted_at) return { ok: false, message: "This mock exam has ended.", ended: true };
  if (isPastDeadline(attempt)) {
    await gradeMockAttempt(db, userId, attempt, true);
    return { ok: false, message: "Time is up: answers after the end don't count.", ended: true };
  }
  const pick = attempt.questions[position];
  if (!pick) return { ok: false, message: "That question isn't in this exam." };
  const answer = display === null ? null : toStored(findQuestion(pick.standard, pick.id), pick.order, display);
  if (display !== null && answer === null) return { ok: false, message: "That option isn't valid." };
  const { error } = await db.from("mock_answers").upsert(
    {
      attempt_id: attempt.id,
      user_id: userId,
      position,
      answer,
      flagged,
      answered_at: new Date().toISOString(),
    },
    { onConflict: "attempt_id,position" },
  );
  if (error) {
    console.error("[mock] save failed", { code: error.code, message: error.message });
    return { ok: false, message: "Your answer wasn't saved. Check your connection and try again." };
  }
  return { ok: true };
}

/** Grades the saved answers, once. Unanswered questions score 0. */
export async function gradeMockAttempt(
  db: Db,
  userId: string,
  attempt: MockAttemptRow,
  auto: boolean,
): Promise<{ ok: boolean; message?: string }> {
  if (attempt.submitted_at) return { ok: true };
  const answers = await getMockAnswers(db, userId, attempt.id);
  const byPosition = new Map(answers.map((a) => [a.position, a.answer]));
  let correct = 0;
  const wrong = new Map<string, { lesson: number; id: string }[]>();
  attempt.questions.forEach((pick, i) => {
    const q = findQuestion(pick.standard, pick.id);
    const a = byPosition.get(i);
    if (!q || a === null || a === undefined) return;
    if (q.type === "true_false" ? a === q.answer : typeof a === "number" && q.options[a]?.correct === true) correct++;
    else if (q.lesson) wrong.set(pick.standard, [...(wrong.get(pick.standard) ?? []), { lesson: q.lesson, id: q.id }]);
  });
  const total = attempt.questions.length;
  const score = total ? correct / total : 0;
  const now = new Date();
  // An exam submitted late (or graded after the time ran out) ends at the deadline.
  const ended =
    attempt.deadline_at && now.getTime() > new Date(attempt.deadline_at).getTime() ? attempt.deadline_at : now.toISOString();
  const { error } = await db
    .from("mock_attempts")
    .update({
      submitted_at: ended,
      auto_submitted: auto,
      correct,
      total,
      score,
      passed: attempt.pass_mark == null ? null : score * 100 >= attempt.pass_mark,
    })
    .eq("id", attempt.id)
    .eq("user_id", userId)
    .is("submitted_at", null);
  if (error) {
    console.error("[mock] grading failed", { code: error.code, message: error.message });
    return { ok: false, message: "Your exam could not be submitted. Please try again." };
  }
  // Wrong answers join the daily review and My mistakes (never throws).
  for (const [standard, questions] of wrong) await addToReview(db, userId, standard, questions);
  return { ok: true };
}

// ---- Results ------------------------------------------------------------------

export type MockResultItem = ResultItem & { standard: string; lesson: number | null };

export type StandardBreakdown = {
  slug: string;
  label: string;
  title: string;
  correct: number;
  total: number;
  /** Lesson parts of the wrong answers, most missed first. */
  reread: { lesson: number; heading: string | undefined; clause: string; misses: number }[];
};

export function mockResults(attempt: MockAttemptRow, answers: MockAnswerRow[]): MockResultItem[] {
  const byPosition = new Map(answers.map((a) => [a.position, a.answer]));
  return attempt.questions.flatMap((pick, i): MockResultItem[] => {
    const q = findQuestion(pick.standard, pick.id);
    if (!q) return [];
    return [
      {
        ...resultItem({ q, order: pick.order }, byPosition.get(i) ?? null),
        standard: pick.standard,
        lesson: q.lesson ?? null,
      },
    ];
  });
}

export function breakdown(items: MockResultItem[]): StandardBreakdown[] {
  const out = new Map<string, StandardBreakdown>();
  for (const item of items) {
    const s = getStandard(item.standard);
    const row =
      out.get(item.standard) ??
      ({ slug: item.standard, label: s?.label ?? item.standard, title: s?.title ?? "", correct: 0, total: 0, reread: [] } as StandardBreakdown);
    row.total += 1;
    if (item.isCorrect) row.correct += 1;
    else if (item.lesson) {
      const key = `${item.lesson}#${item.sectionHeading ?? ""}`;
      const found = row.reread.find((r) => `${r.lesson}#${r.heading ?? ""}` === key);
      if (found) found.misses += 1;
      else row.reread.push({ lesson: item.lesson, heading: item.sectionHeading, clause: item.clause, misses: 1 });
    }
    out.set(item.standard, row);
  }
  return [...out.values()]
    .map((r) => ({ ...r, reread: r.reread.sort((a, b) => b.misses - a.misses) }))
    .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
}

/** Seconds from start to submission (capped at the time limit). */
export function timeTaken(attempt: MockAttemptRow): number | null {
  if (!attempt.submitted_at) return null;
  return Math.max(0, Math.round((new Date(attempt.submitted_at).getTime() - new Date(attempt.started_at).getTime()) / 1000));
}
