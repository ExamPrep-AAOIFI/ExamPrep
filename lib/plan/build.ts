/*
 * The CPSS study plan, built back from the exam date. Pure functions: no
 * database, no clock (today is passed in), so the plan is the same wherever
 * it is worked out and easy to test.
 *
 *   Learn  → standards in pathway order (lessons, then each standard test)
 *   Revise → My mistakes, weak areas, mixed practice, key points and terms
 *   Mock   → the mock papers, spaced out; the last a few days before
 *   Final  → light review only
 *
 * The plan is recalculated from the student's real progress every time it
 * is shown, so being behind simply spreads the remaining work over the time
 * left. Nothing is ever a penalty.
 */

import {
  AHEAD_RATIO,
  FINAL_DAYS,
  LAST_MOCK_DAYS_BEFORE,
  LONG_PLAN_WEEKS,
  MOCK_WEEKS_LONG,
  MOCK_WEEKS_SHORT,
  ON_TRACK_RATIO,
  QUIZ_MINUTES,
  REVISE_SHARE,
  SLIGHTLY_BEHIND_RATIO,
  STANDARD_TEST_MINUTES,
  STUDY_DAYS_PER_WEEK,
} from "./settings";
import { MOCK_PAPERS } from "@/lib/exam/settings";

export type PlanLesson = { position: number; title: string; minutes: number; passed: boolean };
export type PlanStandard = {
  slug: string;
  label: string;
  title: string;
  module: string;
  lessons: PlanLesson[];
  completed: boolean;
};

export type PlanInput = {
  today: string; // YYYY-MM-DD
  examDate: string; // YYYY-MM-DD
  dailyGoal: number; // minutes
  restDay: number; // 0–6
  standards: PlanStandard[]; // published, in pathway order
  /** Standards in the pathway not written yet (shown as "coming"). */
  comingCount: number;
  /** Mock papers that have questions (1-based numbers). */
  readyPapers: number[];
};

export type PlanTask =
  | { kind: "lesson"; slug: string; label: string; position: number; title: string; minutes: number }
  | { kind: "test"; slug: string; label: string; title: string; minutes: number };

export type Phase = { id: "learn" | "revise" | "mock" | "final"; title: string; start: string; end: string };

export type PlanStatus = "ahead" | "on_track" | "slightly_behind" | "behind" | "done";

export type StudyPlan = {
  daysLeft: number;
  phases: Phase[];
  current: Phase["id"];
  status: PlanStatus;
  /** Minutes of learning still to do, and the minutes the learn phase gives. */
  minutesNeeded: number;
  minutesAvailable: number;
  /** A daily goal that would fit the work, if the current one doesn't. */
  suggestedDailyGoal: number | null;
  /** Even 20 minutes a day isn't enough before this exam: offer a later window. */
  suggestLaterWindow: boolean;
  /** This week's learning (learn phase), in order. */
  thisWeek: PlanTask[];
  /** All remaining learning, in order. */
  remaining: PlanTask[];
  mockSchedule: { paper: number; date: string }[];
  comingCount: number;
  lessonsPassed: number;
  lessonsTotal: number;
};

const DAY = 86_400_000;
const toTime = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const toIso = (time: number) => new Date(time).toISOString().slice(0, 10);
const addDays = (iso: string, days: number) => toIso(toTime(iso) + days * DAY);
const daysBetween = (a: string, b: string) => Math.round((toTime(b) - toTime(a)) / DAY);

/** Study days between two dates (inclusive of start, exclusive of end), using 5 study days a week. */
function studyDays(days: number): number {
  return Math.max(0, (days * STUDY_DAYS_PER_WEEK) / 7);
}

export function remainingTasks(standards: PlanStandard[]): PlanTask[] {
  const tasks: PlanTask[] = [];
  for (const s of standards) {
    if (s.completed) continue;
    for (const l of s.lessons) {
      if (l.passed) continue;
      tasks.push({ kind: "lesson", slug: s.slug, label: s.label, position: l.position, title: l.title, minutes: l.minutes + QUIZ_MINUTES });
    }
    if (s.lessons.length > 0) tasks.push({ kind: "test", slug: s.slug, label: s.label, title: s.title, minutes: STANDARD_TEST_MINUTES });
  }
  return tasks;
}

export function phasesFor(today: string, examDate: string): Phase[] {
  const total = Math.max(1, daysBetween(today, examDate));
  const finalStart = addDays(examDate, -Math.min(FINAL_DAYS, Math.floor(total / 4)));
  const mockWeeks = total / 7 >= LONG_PLAN_WEEKS ? MOCK_WEEKS_LONG : MOCK_WEEKS_SHORT;
  const mockDays = Math.min(mockWeeks * 7, Math.floor(total / 3));
  const mockStart = addDays(finalStart, -mockDays);
  const beforeMock = Math.max(0, daysBetween(today, mockStart));
  const reviseDays = Math.max(beforeMock > 14 ? 7 : 0, Math.round(beforeMock * REVISE_SHARE));
  const reviseStart = addDays(mockStart, -reviseDays);
  return [
    { id: "learn", title: "Learn", start: today, end: reviseStart },
    { id: "revise", title: "Revise", start: reviseStart, end: mockStart },
    { id: "mock", title: "Mock exams", start: mockStart, end: finalStart },
    { id: "final", title: "Final days", start: finalStart, end: examDate },
  ];
}

/** Spreads the ready mock papers over the mock phase; the last one LAST_MOCK_DAYS_BEFORE the exam. */
export function mockScheduleFor(mock: Phase, examDate: string, readyPapers: number[]): { paper: number; date: string }[] {
  const papers = readyPapers.slice(0, MOCK_PAPERS);
  if (papers.length === 0) return [];
  const last = addDays(examDate, -LAST_MOCK_DAYS_BEFORE);
  const span = Math.max(0, daysBetween(mock.start, last));
  return papers.map((paper, i) => ({
    paper,
    date: papers.length === 1 ? last : addDays(mock.start, Math.round((span * i) / (papers.length - 1))),
  }));
}

function nextRestDay(today: string, restDay: number): number {
  const weekday = new Date(toTime(today)).getUTCDay();
  return (restDay - weekday + 7) % 7;
}

export function buildPlan(input: PlanInput): StudyPlan {
  const { today, examDate, dailyGoal, standards } = input;
  const daysLeft = daysBetween(today, examDate);
  const phases = phasesFor(today, examDate);
  const current = (phases.find((p) => today >= p.start && today < p.end)?.id ?? "final") as Phase["id"];
  const learn = phases[0];
  const remaining = remainingTasks(standards);
  const minutesNeeded = remaining.reduce((sum, t) => sum + t.minutes, 0);
  const learnStudyDays = studyDays(daysBetween(today, learn.end));
  const minutesAvailable = Math.round(learnStudyDays * dailyGoal);

  let status: PlanStatus;
  if (remaining.length === 0) status = "done";
  else if (minutesAvailable <= 0) status = "behind";
  else {
    const ratio = minutesAvailable / minutesNeeded;
    status = ratio >= AHEAD_RATIO ? "ahead" : ratio >= ON_TRACK_RATIO ? "on_track" : ratio >= SLIGHTLY_BEHIND_RATIO ? "slightly_behind" : "behind";
  }

  // What daily goal would fit the remaining work in the learn phase?
  const needed = learnStudyDays > 0 ? minutesNeeded / learnStudyDays : Infinity;
  const options = [5, 10, 15, 20];
  const fitting = options.find((m) => m >= needed) ?? null;
  const suggestedDailyGoal = status === "slightly_behind" || status === "behind" ? fitting : null;
  const suggestLaterWindow = status === "behind" && fitting === null;

  // This week: from today up to the student's rest day, at their daily goal.
  const weekStudyDays = Math.max(1, Math.min(STUDY_DAYS_PER_WEEK, nextRestDay(today, input.restDay) || STUDY_DAYS_PER_WEEK));
  const pace = minutesAvailable > 0 && minutesNeeded > minutesAvailable ? minutesNeeded / Math.max(1, learnStudyDays) : dailyGoal;
  const budget = current === "learn" ? weekStudyDays * Math.max(dailyGoal, pace) : 0;
  const thisWeek: PlanTask[] = [];
  let used = 0;
  for (const task of remaining) {
    if (thisWeek.length > 0 && used + task.minutes > budget) break;
    if (budget <= 0) break;
    thisWeek.push(task);
    used += task.minutes;
  }

  const lessonsTotal = standards.reduce((n, s) => n + s.lessons.length, 0);
  const lessonsPassed = standards.reduce((n, s) => n + s.lessons.filter((l) => l.passed).length, 0);

  return {
    daysLeft,
    phases,
    current,
    status,
    minutesNeeded,
    minutesAvailable,
    suggestedDailyGoal,
    suggestLaterWindow,
    thisWeek,
    remaining,
    mockSchedule: mockScheduleFor(phases[2], examDate, input.readyPapers),
    comingCount: input.comingCount,
    lessonsPassed,
    lessonsTotal,
  };
}
