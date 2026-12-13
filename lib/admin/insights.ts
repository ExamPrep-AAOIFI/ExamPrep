import "server-only";

import { getAllLessons } from "@/lib/content/load";
import { getQuestions, type Question } from "@/lib/learning/questions";
import type { createClient } from "@/lib/supabase/server";

import { QUALITY_EASY_ABOVE, QUALITY_HARD_BELOW, QUALITY_MIN_ANSWERS } from "./settings";

/*
 * Numbers for the stats and question quality pages. The database adds
 * them up (admin-only / staff-only functions); question texts and correct
 * answers come from the question files, here on the server.
 */

type Client = Awaited<ReturnType<typeof createClient>>;

export type StatsDay = {
  day: string;
  signups: number;
  activeUsers: number;
  weeklyActiveUsers: number;
  lessonsPassed: number;
  quizzesTaken: number;
  averageScore: number | null;
};

export type StatsTotals = {
  signups: number;
  activeUsers: number;
  lessonsPassed: number;
  quizzesTaken: number;
  averageScore: number | null;
  passRate: number | null;
};

const num = (v: unknown) => (v == null ? 0 : Number(v));
const maybe = (v: unknown) => (v == null ? null : Number(v));

export async function getStats(
  db: Client,
  days: number,
): Promise<{ days: StatsDay[]; totals: StatsTotals } | null> {
  const [daily, totals] = await Promise.all([
    db.rpc("admin_stats", { p_days: days }),
    db.rpc("admin_stats_totals", { p_days: days }),
  ]);
  if (daily.error || totals.error) {
    const e = daily.error ?? totals.error;
    console.error("[admin] stats failed", { code: e?.code, message: e?.message });
    return null;
  }
  const t = ((totals.data ?? []) as Record<string, unknown>[])[0] ?? {};
  return {
    days: ((daily.data ?? []) as Record<string, unknown>[]).map((r) => ({
      day: String(r.day),
      signups: num(r.signups),
      activeUsers: num(r.active_users),
      weeklyActiveUsers: num(r.weekly_active_users),
      lessonsPassed: num(r.lessons_passed),
      quizzesTaken: num(r.quizzes_taken),
      averageScore: maybe(r.average_score),
    })),
    totals: {
      signups: num(t.signups),
      activeUsers: num(t.active_users),
      lessonsPassed: num(t.lessons_passed),
      quizzesTaken: num(t.quizzes_taken),
      averageScore: maybe(t.average_score),
      passRate: maybe(t.pass_rate),
    },
  };
}

// --- Question quality --------------------------------------------------------

export type QuestionFlag = "check" | "easy" | null;

export type QuestionQuality = {
  id: string;
  prompt: string;
  type: Question["type"];
  answered: number;
  correct: number;
  /** Share correct, 0 to 1 (null when never answered). */
  rate: number | null;
  flag: QuestionFlag;
  /** The wrong answer chosen most, with how often. */
  topWrong: { label: string; times: number } | null;
};

export type LessonQuality = {
  lesson: number;
  title: string;
  attempts: number;
  passRate: number | null;
  averageScore: number | null;
  questions: QuestionQuality[];
};

function isCorrect(q: Question, answer: string): boolean {
  if (q.type === "true_false") return answer === String(q.answer);
  const i = Number(answer);
  return Number.isInteger(i) && q.options[i]?.correct === true;
}

function answerLabel(q: Question, answer: string): string {
  if (answer === "null") return "No answer";
  if (q.type === "true_false") return answer === "true" ? "True" : "False";
  const i = Number(answer);
  const text = q.options[i]?.text;
  return text ? `${String.fromCharCode(65 + i)}. ${text}` : `Option ${i + 1}`;
}

export function flagFor(answered: number, rate: number | null): QuestionFlag {
  if (rate == null || answered < QUALITY_MIN_ANSWERS) return null;
  if (rate < QUALITY_HARD_BELOW) return "check";
  if (rate > QUALITY_EASY_ABOVE) return "easy";
  return null;
}

export async function getQuality(db: Client, slug: string): Promise<LessonQuality[] | null> {
  const [lessons, answers] = await Promise.all([
    db.rpc("lesson_quiz_stats", { p_standard: slug }),
    db.rpc("question_answer_stats", { p_standard: slug }),
  ]);
  if (lessons.error || answers.error) {
    const e = lessons.error ?? answers.error;
    console.error("[admin] quality failed", { code: e?.code, message: e?.message });
    return null;
  }
  const lessonRows = new Map(
    ((lessons.data ?? []) as Record<string, unknown>[]).map((r) => [Number(r.lesson), r]),
  );
  // lesson → question id → answer → times
  const counts = new Map<string, Map<string, number>>();
  for (const r of (answers.data ?? []) as Record<string, unknown>[]) {
    const key = `${r.lesson}:${r.question_id}`;
    const m = counts.get(key) ?? new Map<string, number>();
    m.set(String(r.answer), Number(r.times));
    counts.set(key, m);
  }

  return getAllLessons(slug).map((lesson, i) => {
    const n = i + 1;
    const row = lessonRows.get(n);
    const attempts = num(row?.attempts);
    const questions = getQuestions(slug, n).map((q): QuestionQuality => {
      const byAnswer = counts.get(`${n}:${q.id}`) ?? new Map<string, number>();
      let answered = 0;
      let correct = 0;
      let topWrong: QuestionQuality["topWrong"] = null;
      for (const [answer, times] of byAnswer) {
        answered += times;
        if (isCorrect(q, answer)) correct += times;
        else if (answer !== "null" && (!topWrong || times > topWrong.times)) {
          topWrong = { label: answerLabel(q, answer), times };
        }
      }
      const rate = answered ? correct / answered : null;
      return { id: q.id, prompt: q.prompt, type: q.type, answered, correct, rate, flag: flagFor(answered, rate), topWrong };
    });
    return {
      lesson: n,
      title: lesson.title,
      attempts,
      passRate: attempts ? num(row?.passed) / attempts : null,
      averageScore: maybe(row?.average_score),
      questions,
    };
  });
}
