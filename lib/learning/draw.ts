import "server-only";

import { randomInt } from "node:crypto";

import type { Question } from "./questions";
import { DIFFICULTY_TARGET, QUESTION_MIX, QUESTIONS_PER_ATTEMPT } from "./settings";
import type { Difficulty, QuestionType } from "./types";

/*
 * Draws one quiz attempt from a lesson's pool: the type mix from
 * settings.ts, close to the difficulty target, avoiding the questions of
 * the student's previous attempt where the pool allows. Runs on the server.
 */

export type DrawnAttempt = {
  /** Question ids, in the order they are shown. */
  questionIds: string[];
  /**
   * For each shown question, the original option indexes in display order
   * (e.g. [2, 0, 3, 1]); empty for true/false.
   */
  optionOrder: number[][];
};

export function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Whole-number difficulty quotas for `total` questions (largest remainder). */
export function difficultyQuotas(total: number): Record<Difficulty, number> {
  const entries = Object.entries(DIFFICULTY_TARGET) as [Difficulty, number][];
  const exact = entries.map(([d, share]) => [d, share * total] as const);
  const quotas = Object.fromEntries(exact.map(([d, x]) => [d, Math.floor(x)])) as Record<
    Difficulty,
    number
  >;
  let left = total - Object.values(quotas).reduce((a, b) => a + b, 0);
  for (const [d] of [...exact].sort((a, b) => (b[1] % 1) - (a[1] % 1))) {
    if (left-- <= 0) break;
    quotas[d] += 1;
  }
  return quotas;
}

export function drawAttempt(pool: Question[], previousIds: string[] = []): DrawnAttempt {
  const seen = new Set(previousIds);
  const quotas = difficultyQuotas(QUESTIONS_PER_ATTEMPT);
  const taken: Record<Difficulty, number> = { easy: 0, medium: 0, hard: 0 };
  const picked: Question[] = [];

  // Fill the scarcest types first, so they get first say on difficulty.
  const types = (Object.keys(QUESTION_MIX) as QuestionType[]).sort(
    (a, b) =>
      pool.filter((q) => q.type === a).length / QUESTION_MIX[a] -
      pool.filter((q) => q.type === b).length / QUESTION_MIX[b],
  );

  for (const type of types) {
    // Unseen questions first (in random order), then seen ones if needed.
    const ofType = pool.filter((q) => q.type === type);
    let candidates = [
      ...shuffle(ofType.filter((q) => !seen.has(q.id))),
      ...shuffle(ofType.filter((q) => seen.has(q.id))),
    ];

    for (let n = 0; n < QUESTION_MIX[type] && candidates.length > 0; n++) {
      // Prefer unseen questions while any remain for this type.
      const fresh = candidates.filter((q) => !seen.has(q.id));
      const usable = fresh.length > 0 ? fresh : candidates;
      // Then the difficulty furthest below its quota.
      const gap = (d: Difficulty) => quotas[d] - taken[d];
      const best = usable.reduce((a, b) => (gap(b.difficulty) > gap(a.difficulty) ? b : a));
      picked.push(best);
      taken[best.difficulty] += 1;
      candidates = candidates.filter((q) => q !== best);
    }
  }

  const ordered = shuffle(picked);
  return {
    questionIds: ordered.map((q) => q.id),
    optionOrder: optionOrders(ordered),
  };
}

/**
 * Option display orders for drawn questions: empty for true/false, the
 * written order for `shuffle_options: false`, else shuffled.
 */
export function optionOrders(questions: Question[]): number[][] {
  return questions.map((q) => {
    if (q.type === "true_false") return [];
    const written = q.options.map((_, i) => i);
    return q.shuffleOptions ? shuffle(written) : written;
  });
}

/**
 * A practice quiz: `size` questions from `pool` (the chosen lessons), of
 * one difficulty or Mixed (close to the lesson-quiz difficulty target),
 * questions not seen in `recentIds` first. Fewer if the pool is smaller.
 */
export function drawPractice(
  pool: Question[],
  size: number,
  difficulty: Difficulty | "mixed",
  recentIds: string[] = [],
): DrawnAttempt {
  const recent = new Set(recentIds);
  const fresh = <T extends Question>(qs: T[]) => [
    ...shuffle(qs.filter((q) => !recent.has(q.id))),
    ...shuffle(qs.filter((q) => recent.has(q.id))),
  ];
  let picked: Question[];
  if (difficulty !== "mixed") {
    picked = fresh(pool.filter((q) => q.difficulty === difficulty)).slice(0, size);
  } else {
    const quotas = difficultyQuotas(size);
    picked = [];
    for (const d of Object.keys(quotas) as Difficulty[]) {
      picked.push(...fresh(pool.filter((q) => q.difficulty === d)).slice(0, quotas[d]));
    }
    // Top up from any difficulty when one level runs short.
    if (picked.length < size) {
      const chosen = new Set(picked.map((q) => q.id));
      picked.push(...fresh(pool.filter((q) => !chosen.has(q.id))).slice(0, size - picked.length));
    }
  }
  const ordered = shuffle(picked);
  return { questionIds: ordered.map((q) => q.id), optionOrder: optionOrders(ordered) };
}
