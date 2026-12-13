import "server-only";

import { createHash } from "node:crypto";

import { getLessons, getStandards } from "@/lib/content/load";
import { resultItem, type ResultItem, type ShownQuestion } from "@/lib/learning/attempts";
import { shuffle } from "@/lib/learning/draw";
import { getQuestions, type Question } from "@/lib/learning/questions";
import type { QuizQuestionView } from "@/lib/learning/types";
import type { SupabaseClient } from "@supabase/supabase-js";

/*
 * Questions for challenges: lesson-quiz questions, only from lessons the
 * player (or every player) has passed. A drawn question is stored as a
 * reference with its option order, so answers are graded on the server and
 * never sent before answering.
 */

export type QuestionRef = { standard: string; lesson: number; id: string; order: number[] };

type PoolItem = { standard: string; lesson: number; q: Question };

/** "ss01:2" for each lesson. */
export const lessonKey = (standard: string, lesson: number) => `${standard}:${lesson}`;

/** Each user's passed lessons that students can still see, as lessonKey()s. */
export async function passedLessonKeys(db: SupabaseClient, userIds: string[]): Promise<Map<string, Set<string>>> {
  const out = new Map(userIds.map((id) => [id, new Set<string>()]));
  if (userIds.length === 0) return out;
  const { data, error } = await db
    .from("lesson_progress")
    .select("user_id, standard, lesson")
    .in("user_id", userIds)
    .eq("status", "passed");
  if (error) throw new Error(`Could not read lesson progress: ${error.message}`);
  const visible = new Map(getStandards().map((s) => [s.slug, getLessons(s.slug).length]));
  for (const r of (data ?? []) as { user_id: string; standard: string; lesson: number }[]) {
    if (Number(r.lesson) <= (visible.get(r.standard) ?? 0)) out.get(r.user_id)?.add(lessonKey(r.standard, Number(r.lesson)));
  }
  return out;
}

/** Lessons every one of these users passed. */
export function commonLessons(passed: Map<string, Set<string>>): Set<string> {
  const sets = [...passed.values()];
  if (sets.length === 0) return new Set();
  return new Set([...sets[0]].filter((k) => sets.every((s) => s.has(k))));
}

/** The questions of these lessons ("ss01:2" keys). */
export function challengePool(lessons: Set<string>): PoolItem[] {
  return getStandards().flatMap((s) =>
    getLessons(s.slug).flatMap((_, i) =>
      lessons.has(lessonKey(s.slug, i + 1)) ? getQuestions(s.slug, i + 1).map((q) => ({ standard: s.slug, lesson: i + 1, q })) : [],
    ),
  );
}

/** Passed lessons grouped by standard, for the choosers: { ss01: [1, 2] }. */
export function lessonsByStandard(keys: Set<string>): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  for (const k of keys) {
    const [standard, lesson] = k.split(":");
    (out[standard] ??= []).push(Number(lesson));
  }
  for (const list of Object.values(out)) list.sort((a, b) => a - b);
  return out;
}

export function findQuestion(ref: Pick<QuestionRef, "standard" | "lesson" | "id">): Question | undefined {
  return getQuestions(ref.standard, ref.lesson).find((q) => q.id === ref.id);
}

/** A seeded random number source (mulberry32), so a day's draw is the same for everyone. */
function seeded(seed: string): () => number {
  let a = createHash("sha256").update(seed).digest().readUInt32LE(0);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWith<T>(items: T[], random: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function orderFor(q: Question, random?: () => number): number[] {
  if (q.type === "true_false") return [];
  const written = q.options.map((_, i) => i);
  if (!q.shuffleOptions) return written;
  return random ? shuffleWith(written, random) : shuffle(written);
}

/**
 * The daily challenge: every question gets a rank from the day alone, and
 * each student gets the best-ranked `n` from the lessons they passed. So
 * everyone with the same lessons gets the same questions, in the same order
 * and with the same option order.
 */
export function drawDaily(day: string, lessons: Set<string>, n: number): QuestionRef[] {
  const rank = (id: string) => createHash("sha256").update(`daily:${day}:${id}`).digest().readUInt32BE(0);
  return challengePool(lessons)
    .map((item) => ({ item, r: rank(`${item.standard}:${item.q.id}`) }))
    .sort((a, b) => a.r - b.r)
    .slice(0, n)
    .map(({ item: { standard, lesson, q } }) => ({
      standard,
      lesson,
      id: q.id,
      order: orderFor(q, seeded(`daily:${day}:${standard}:${q.id}`)),
    }));
}

/** `n` random questions from these lessons, spread across them as evenly as possible. */
export function drawChallenge(n: number, lessons: Set<string>): QuestionRef[] {
  const mix = <T,>(items: T[]) => shuffle(items);
  // Group by standard and lesson, then take one from each group in turn.
  const groups = new Map<string, PoolItem[]>();
  for (const item of challengePool(lessons)) {
    const key = `${item.standard}:${item.lesson}`;
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  const queues = mix([...groups.values()].map((g) => mix(g)));
  const picked: PoolItem[] = [];
  while (picked.length < n && queues.some((q) => q.length > 0)) {
    for (const queue of queues) {
      const item = queue.shift();
      if (item && picked.length < n) picked.push(item);
    }
  }
  return mix(picked).map(({ standard, lesson, q }) => ({ standard, lesson, id: q.id, order: orderFor(q) }));
}

export function shown(ref: QuestionRef): ShownQuestion | null {
  const q = findQuestion(ref);
  return q ? { q, order: ref.order } : null;
}

/** Prompt and option texts only. */
export function viewOf(ref: QuestionRef): QuizQuestionView {
  const s = shown(ref);
  if (!s) return { type: "mcq", prompt: "This question was removed. Choose any option.", options: ["A", "B", "C", "D"] };
  return {
    type: s.q.type,
    prompt: s.q.prompt,
    options: s.q.type === "true_false" ? ["True", "False"] : s.order.map((o) => s.q.options[o]?.text ?? ""),
  };
}

/** The display index of the correct option (only after answering). */
export function correctDisplay(ref: QuestionRef): number | null {
  const s = shown(ref);
  if (!s) return null;
  if (s.q.type === "true_false") return s.q.answer ? 0 : 1;
  const i = s.order.findIndex((o) => s.q.options[o]?.correct);
  return i >= 0 ? i : null;
}

/** Display index → stored answer, and whether it is right. Null if invalid. */
export function grade(ref: QuestionRef, display: number): { stored: number | boolean; correct: boolean } | null {
  const s = shown(ref);
  if (!s || !Number.isInteger(display) || display < 0) return null;
  if (s.q.type === "true_false") {
    if (display > 1) return null;
    const chosen = display === 0;
    return { stored: chosen, correct: chosen === s.q.answer };
  }
  if (display >= s.order.length) return null;
  const original = s.order[display];
  return { stored: original, correct: s.q.options[original]?.correct === true };
}

export type ChallengeResultItem = ResultItem & { standard: string; lesson: number };

export function resultOf(ref: QuestionRef, stored: number | boolean | null): ChallengeResultItem | null {
  const s = shown(ref);
  if (!s) return null;
  return { ...resultItem(s, stored), standard: ref.standard, lesson: ref.lesson };
}
