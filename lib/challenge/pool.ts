import "server-only";

import { createHash } from "node:crypto";

import { getLessons, getStandards } from "@/lib/content/load";
import { resultItem, type ResultItem, type ShownQuestion } from "@/lib/learning/attempts";
import { shuffle } from "@/lib/learning/draw";
import { getQuestions, type Question } from "@/lib/learning/questions";
import type { QuizQuestionView } from "@/lib/learning/types";

/*
 * Questions for challenges: lesson-quiz questions of every lesson students
 * can see. A drawn question is stored as a reference with its option order,
 * so answers are graded on the server and never sent before answering.
 */

export type QuestionRef = { standard: string; lesson: number; id: string; order: number[] };

type PoolItem = { standard: string; lesson: number; q: Question };

export function challengePool(): PoolItem[] {
  return getStandards().flatMap((s) =>
    getLessons(s.slug).flatMap((_, i) => getQuestions(s.slug, i + 1).map((q) => ({ standard: s.slug, lesson: i + 1, q }))),
  );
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
 * `n` questions, spread across standards and lessons as evenly as the pool
 * allows. With a seed, the draw (and option order) is the same for everyone.
 */
export function drawChallenge(n: number, seed?: string): QuestionRef[] {
  const random = seed ? seeded(seed) : undefined;
  const mix = <T,>(items: T[]) => (random ? shuffleWith(items, random) : shuffle(items));
  // Group by standard and lesson, then take one from each group in turn.
  const groups = new Map<string, PoolItem[]>();
  for (const item of challengePool()) {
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
  return mix(picked).map(({ standard, lesson, q }) => ({ standard, lesson, id: q.id, order: orderFor(q, random) }));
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
