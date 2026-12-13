import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { CurrentUser } from "@/lib/auth/profile";
import { getLessons, getStandards } from "@/lib/content/load";
import { routes } from "@/lib/content/routes";
import { ATTEMPT_COLUMNS, buildResults, type AttemptRow } from "@/lib/learning/attempts";
import { computeStatuses, type ProgressRow } from "@/lib/learning/progress";
import { isStandardOpen, readStandardAccess, standardOrder } from "@/lib/learning/standard-access";
import type { LessonStatus } from "@/lib/learning/types";
import { buildPracticeResults, PRACTICE_COLUMNS, type PracticeAttemptRow } from "@/lib/practice/quiz";
import { findQuestion } from "@/lib/practice/review";
import { practiceRoutes } from "@/lib/practice/routes";
import { addDays, summariseStreaks, todayIn, type ActivityDay, type StreakSummary } from "@/lib/profile/dates";

import { CALENDAR_WEEKS, WEAK_AREA_MIN_ANSWERS, WEAK_AREAS_LIMIT } from "./settings";

/*
 * The Progress screen's numbers, read with the user's own client (every
 * table here is readable by its owner). Answers are graded again here, on
 * the server, against the question files.
 */

type Db = SupabaseClient;

export type WeekDay = { day: string; minutes: number; goal: number };

export type CalendarDay = {
  day: string;
  state: "active" | "freeze" | "missed" | "future" | "none";
  today: boolean;
};

export type LessonLine = {
  standard: string;
  standardLabel: string;
  position: number;
  title: string;
  status: LessonStatus;
  bestScore: number | null;
  attempts: number;
};

export type WeakArea = {
  standard: string;
  standardLabel: string;
  lesson: number;
  section: string | null;
  title: string;
  clauses: string[];
  wrong: number;
  answered: number;
  rereadHref: string;
  /** "Practise this": only for passed lessons (practice quizzes use those). */
  practiseHref: string | null;
};

export type ProgressData = {
  today: string;
  passed: number;
  total: number;
  week: WeekDay[];
  streak: StreakSummary;
  calendar: CalendarDay[];
  lessons: LessonLine[];
  weak: WeakArea[];
};

/** The last 7 days, oldest first, with each day's goal (today: the current goal). */
export function weekOf(days: ActivityDay[], today: string, goal: number): WeekDay[] {
  const byDay = new Map(days.map((d) => [d.day, d]));
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDays(today, i - 6);
    const row = byDay.get(day);
    return { day, minutes: row?.minutes ?? 0, goal: row?.goal_minutes ?? goal };
  });
}

/** Whole weeks (Monday first) ending with the week of `today`. */
export function calendarOf(streak: StreakSummary, today: string, firstDay: string | null): CalendarDay[] {
  const weekday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7; // Monday = 0
  const start = addDays(today, -weekday - (CALENDAR_WEEKS - 1) * 7);
  const active = new Set(streak.activeDays);
  const frozen = new Set(streak.freezesUsed);
  return Array.from({ length: CALENDAR_WEEKS * 7 }, (_, i) => {
    const day = addDays(start, i);
    const state: CalendarDay["state"] =
      day > today
        ? "future"
        : active.has(day)
          ? "active"
          : frozen.has(day)
            ? "freeze"
            : day === today || !firstDay || day < firstDay
              ? "none"
              : "missed";
    return { day, state, today: day === today };
  });
}

type Answer = { standard: string; lesson: number; section: string | null; clause: string; correct: boolean };

export async function getProgress(db: Db, user: CurrentUser): Promise<ProgressData> {
  const today = todayIn(user.timeZone);
  const [activity, progress, quizzes, practice, reviews] = await Promise.all([
    db.from("daily_activity").select("day, minutes, goal_minutes").eq("user_id", user.id).order("day").limit(5000),
    db.from("lesson_progress").select("standard, lesson, status, best_score").eq("user_id", user.id),
    db.from("quiz_attempts").select(ATTEMPT_COLUMNS).eq("user_id", user.id).not("submitted_at", "is", null).limit(1000),
    db.from("practice_attempts").select(PRACTICE_COLUMNS).eq("user_id", user.id).not("submitted_at", "is", null).limit(1000),
    db
      .from("review_answers")
      .select("standard, lesson, item_id, correct")
      .eq("user_id", user.id)
      .eq("kind", "question")
      .limit(5000),
  ]);
  if (activity.error || progress.error || quizzes.error) {
    const e = activity.error ?? progress.error ?? quizzes.error;
    throw new Error(`Could not read progress: ${e?.message}`);
  }

  const days = (activity.data ?? []) as ActivityDay[];
  const streak = summariseStreaks(days, today);
  const firstDay = days[0]?.day ?? null;

  // Lessons, per standard.
  const rows = (progress.data ?? []) as (ProgressRow & { standard: string })[];
  const attempts = (quizzes.data ?? []) as AttemptRow[];
  const lessons: LessonLine[] = [];
  const passedSet = new Set<string>();
  const access = await readStandardAccess(db, user.id);
  const order = standardOrder();
  for (const standard of getStandards()) {
    const list = getLessons(standard.slug);
    const statuses = computeStatuses(
      list.length,
      rows.filter((r) => r.standard === standard.slug).map((r) => ({ ...r, lesson: Number(r.lesson) })),
      isStandardOpen(standard.slug, order, access),
    );
    for (const s of statuses) {
      if (s.status === "passed") passedSet.add(`${standard.slug}:${s.position}`);
      lessons.push({
        standard: standard.slug,
        standardLabel: standard.label,
        position: s.position,
        title: list[s.position - 1].title,
        status: s.status,
        bestScore: s.bestScore,
        attempts: attempts.filter((a) => a.standard === standard.slug && Number(a.lesson) === s.position).length,
      });
    }
  }

  // Every graded answer: lesson quizzes, practice quizzes, daily review.
  const answers: Answer[] = [];
  for (const a of attempts) {
    if (Number(a.lesson) > getLessons(a.standard).length) continue;
    for (const r of buildResults(a)) {
      answers.push({ standard: a.standard, lesson: Number(a.lesson), section: r.sectionHeading ?? null, clause: r.clause, correct: r.isCorrect });
    }
  }
  for (const a of (practice.error ? [] : (practice.data ?? [])) as PracticeAttemptRow[]) {
    for (const r of buildPracticeResults(a)) {
      if (r.lesson > getLessons(a.standard).length) continue;
      answers.push({ standard: a.standard, lesson: r.lesson, section: r.sectionHeading ?? null, clause: r.clause, correct: r.isCorrect });
    }
  }
  for (const r of (reviews.error ? [] : (reviews.data ?? [])) as { standard: string; lesson: number | null; item_id: string; correct: boolean }[]) {
    if (r.lesson == null || r.lesson > getLessons(r.standard).length) continue;
    const q = findQuestion(r.standard, r.lesson, r.item_id);
    if (!q) continue;
    answers.push({ standard: r.standard, lesson: r.lesson, section: q.sectionHeading ?? null, clause: q.clause, correct: r.correct });
  }

  return {
    today,
    passed: passedSet.size,
    total: lessons.length,
    week: weekOf(days, today, user.dailyGoalMinutes),
    streak,
    calendar: calendarOf(streak, today, firstDay),
    lessons,
    weak: weakAreas(answers, passedSet),
  };
}

/** The lesson parts with the most wrong answers. */
export function weakAreas(answers: Answer[], passed: Set<string>): WeakArea[] {
  const groups = new Map<string, { a: Answer; wrong: number; answered: number; clauses: Set<string> }>();
  for (const a of answers) {
    const key = `${a.standard}:${a.lesson}:${a.section ?? ""}`;
    const g = groups.get(key) ?? { a, wrong: 0, answered: 0, clauses: new Set<string>() };
    g.answered++;
    if (!a.correct) {
      g.wrong++;
      a.clause.split(/[,;]/).map((c) => c.trim()).filter(Boolean).forEach((c) => g.clauses.add(c));
    }
    groups.set(key, g);
  }
  return [...groups.values()]
    .filter((g) => g.wrong > 0 && g.answered >= WEAK_AREA_MIN_ANSWERS)
    .sort((x, y) => y.wrong / y.answered - x.wrong / x.answered || y.wrong - x.wrong)
    .slice(0, WEAK_AREAS_LIMIT)
    .map(({ a, wrong, answered, clauses }) => {
      const lesson = getLessons(a.standard)[a.lesson - 1];
      const heading = a.section ? lesson?.toc.find((t) => t.id === a.section) : undefined;
      const label = getStandards().find((s) => s.slug === a.standard)?.label ?? a.standard;
      return {
        standard: a.standard,
        standardLabel: label,
        lesson: a.lesson,
        section: heading ? a.section : null,
        title: heading?.text ?? lesson?.title ?? `Lesson ${a.lesson}`,
        clauses: [...clauses].sort(),
        wrong,
        answered,
        rereadHref: `${routes.lesson(a.standard, a.lesson)}${heading ? `#${heading.id}` : ""}`,
        practiseHref: passed.has(`${a.standard}:${a.lesson}`)
          ? practiceRoutes.setup({ standard: a.standard, lessons: String(a.lesson), section: heading ? heading.id : undefined })
          : null,
      };
    });
}
