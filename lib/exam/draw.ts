import "server-only";

import { optionOrders, shuffle } from "@/lib/learning/draw";
import type { Question } from "@/lib/learning/questions";

/*
 * Draws a mock exam across standards: as even a spread as the banks allow
 * (at least one question per standard when there are enough questions),
 * and a true/false share as close to the setting as the banks allow. When
 * the banks hold fewer questions than the setting, everything available is
 * used and the attempt is a "mini mock".
 */

export type MockBank = { standard: string; questions: Question[] };
export type MockPick = { standard: string; id: string; order: number[] };

export type MockPlan = {
  picks: MockPick[];
  mini: boolean;
  /** Questions per standard. */
  perStandard: Record<string, number>;
  trueFalse: number;
};

/** How many questions each bank gives: round robin, capped by bank size. Pure. */
export function spread(sizes: number[], n: number): number[] {
  const counts = sizes.map(() => 0);
  let left = Math.min(n, sizes.reduce((a, b) => a + b, 0));
  while (left > 0) {
    for (let i = 0; i < sizes.length && left > 0; i++) {
      if (counts[i] < sizes[i]) {
        counts[i] += 1;
        left -= 1;
      }
    }
  }
  return counts;
}

/**
 * True/false questions per bank: as close to `share` of each bank's count
 * as possible, adding up to the overall target where the banks allow. Pure.
 */
export function trueFalseSplit(
  counts: number[],
  tfAvailable: number[],
  otherAvailable: number[],
  share: number,
): number[] {
  const lo = counts.map((k, i) => Math.max(0, k - otherAvailable[i]));
  const hi = counts.map((k, i) => Math.min(k, tfAvailable[i]));
  const total = counts.reduce((a, b) => a + b, 0);
  const target = Math.min(
    hi.reduce((a, b) => a + b, 0),
    Math.max(lo.reduce((a, b) => a + b, 0), Math.round(total * share)),
  );
  const tf = counts.map((k, i) => Math.min(hi[i], Math.max(lo[i], Math.round(k * share))));
  let sum = tf.reduce((a, b) => a + b, 0);
  while (sum !== target) {
    const up = sum < target;
    // The bank furthest from its fair share, in the direction needed.
    let best = -1;
    let bestGap = -Infinity;
    counts.forEach((k, i) => {
      const room = up ? tf[i] < hi[i] : tf[i] > lo[i];
      const gap = up ? k * share - tf[i] : tf[i] - k * share;
      if (room && gap > bestGap) {
        best = i;
        bestGap = gap;
      }
    });
    if (best < 0) break;
    tf[best] += up ? 1 : -1;
    sum += up ? 1 : -1;
  }
  return tf;
}

export function planMock(banks: MockBank[], questionCount: number, trueFalseShare: number): MockPlan {
  const usable = shuffle(banks.filter((b) => b.questions.length > 0));
  const sizes = usable.map((b) => b.questions.length);
  const available = sizes.reduce((a, b) => a + b, 0);
  const counts = spread(sizes, questionCount);
  const tfOf = (b: MockBank) => b.questions.filter((q) => q.type === "true_false");
  const otherOf = (b: MockBank) => b.questions.filter((q) => q.type !== "true_false");
  const tf = trueFalseSplit(
    counts,
    usable.map((b) => tfOf(b).length),
    usable.map((b) => otherOf(b).length),
    trueFalseShare / 100,
  );

  const chosen: { standard: string; q: Question }[] = [];
  usable.forEach((bank, i) => {
    const picked = [...shuffle(tfOf(bank)).slice(0, tf[i]), ...shuffle(otherOf(bank)).slice(0, counts[i] - tf[i])];
    chosen.push(...picked.map((q) => ({ standard: bank.standard, q })));
  });
  const ordered = shuffle(chosen);
  const orders = optionOrders(ordered.map((c) => c.q));
  return {
    picks: ordered.map((c, i) => ({ standard: c.standard, id: c.q.id, order: orders[i] })),
    mini: available < questionCount,
    perStandard: Object.fromEntries(usable.map((b, i) => [b.standard, counts[i]])),
    trueFalse: tf.reduce((a, b) => a + b, 0),
  };
}

/** The questions of fixed paper `paper`, from every bank, in a fresh order. */
export function paperQuestions(banks: MockBank[], paper: number): { standard: string; q: Question }[] {
  return banks.flatMap((b) => b.questions.filter((q) => q.paper === paper).map((q) => ({ standard: b.standard, q })));
}

/**
 * A fixed paper: always the same questions (those tagged `paper:` in
 * mock.yaml), shuffled, with fresh option orders. Fewer questions than the
 * exam setting = a mini mock.
 */
export function planPaper(banks: MockBank[], paper: number, questionCount: number): MockPlan {
  const ordered = shuffle(paperQuestions(banks, paper));
  const orders = optionOrders(ordered.map((c) => c.q));
  const perStandard: Record<string, number> = {};
  for (const c of ordered) perStandard[c.standard] = (perStandard[c.standard] ?? 0) + 1;
  return {
    picks: ordered.map((c, i) => ({ standard: c.standard, id: c.q.id, order: orders[i] })),
    mini: ordered.length < questionCount,
    perStandard,
    trueFalse: ordered.filter((c) => c.q.type === "true_false").length,
  };
}
