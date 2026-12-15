import { test } from "node:test";
import assert from "node:assert/strict";

import { difficultyQuotas, drawAttempt, drawMixed, drawPractice, optionOrders, scaledMix } from "@/lib/learning/draw";
import { refersToOtherOptions, needsFixedOrder } from "@/lib/learning/option-order";
import { DIFFICULTY_TARGET, QUESTION_MIX, QUESTIONS_PER_ATTEMPT } from "@/lib/learning/settings";
import { paperQuestions, planMock, planPaper, spread, trueFalseSplit, type MockBank } from "@/lib/exam/draw";
import type { Question } from "@/lib/learning/questions";

import { q } from "./helpers";

const LEVELS = ["easy", "medium", "hard"] as const;
/** A generous pool: `per` questions of every type × difficulty. */
function pool(per = 4, prefix = "p"): Question[] {
  const out: Question[] = [];
  for (const type of Object.keys(QUESTION_MIX) as (keyof typeof QUESTION_MIX)[])
    for (const difficulty of LEVELS)
      for (let i = 0; i < per; i++) out.push(q({ id: `${prefix}-${type}-${difficulty}-${i}`, type, difficulty }));
  return out;
}
const byId = (qs: Question[]) => new Map(qs.map((x) => [x.id, x]));
const isPermutation = (order: number[], n: number) => order.length === n && [...order].sort().join() === [...Array(n).keys()].join();

test("difficulty quotas and scaled mixes add up exactly", () => {
  for (const total of [1, 5, 10, 15, 25, 60]) {
    const quotas = difficultyQuotas(total);
    assert.equal(quotas.easy + quotas.medium + quotas.hard, total);
    for (const d of LEVELS) assert.ok(Math.abs(quotas[d] - DIFFICULTY_TARGET[d] * total) < 1);
    const mix = scaledMix(total);
    assert.equal(Object.values(mix).reduce((a, b) => a + b, 0), total);
  }
  assert.deepEqual(scaledMix(QUESTIONS_PER_ATTEMPT), { ...QUESTION_MIX });
});

test("a lesson quiz has the type mix, no repeats, and valid option orders", () => {
  const p = pool();
  const map = byId(p);
  for (let round = 0; round < 50; round++) {
    const drawn = drawAttempt(p);
    assert.equal(drawn.questionIds.length, QUESTIONS_PER_ATTEMPT);
    assert.equal(new Set(drawn.questionIds).size, drawn.questionIds.length, "no question twice");
    const counts: Record<string, number> = {};
    drawn.questionIds.forEach((id, i) => {
      const question = map.get(id)!;
      counts[question.type] = (counts[question.type] ?? 0) + 1;
      const order = drawn.optionOrder[i];
      if (question.type === "true_false") assert.deepEqual(order, []);
      else assert.ok(isPermutation(order, question.options.length));
    });
    assert.deepEqual(counts, { ...QUESTION_MIX });
  }
});

test("the next attempt avoids the previous attempt's questions when the pool allows", () => {
  const p = pool(8); // 24 per type: room for two attempts without repeats
  const first = drawAttempt(p);
  const second = drawAttempt(p, first.questionIds);
  const overlap = second.questionIds.filter((id) => first.questionIds.includes(id));
  assert.equal(overlap.length, 0);
});

test("a small pool still gives what it has, without repeats", () => {
  const small = [q({ type: "mcq" }), q({ type: "mcq" }), q({ type: "true_false" })];
  const drawn = drawMixed(small, QUESTION_MIX, [], true);
  assert.equal(drawn.questionIds.length, 3);
  assert.equal(new Set(drawn.questionIds).size, 3);
});

test("shuffle_options: false keeps the written order; others really shuffle", () => {
  const fixed = q({ shuffleOptions: false });
  const free = q();
  const seen = new Set<string>();
  for (let i = 0; i < 200; i++) {
    const [a, b] = optionOrders([fixed, free]);
    assert.deepEqual(a, [0, 1, 2, 3]);
    seen.add(b.join());
  }
  assert.ok(seen.size > 5, "options are shuffled");
});

test("options that refer to each other need a fixed order", () => {
  assert.ok(refersToOtherOptions("All of the above"));
  assert.ok(refersToOtherOptions("Both A and B"));
  assert.ok(refersToOtherOptions("None of the above"));
  assert.ok(!refersToOtherOptions("A sale of gold for silver"));
  assert.ok(needsFixedOrder([{ text: "x" }, { text: "y" }, { text: "z" }, { text: "All of the above" }]));
});

test("practice quizzes respect difficulty and prefer unseen questions", () => {
  const p = pool(4);
  const hard = drawPractice(p, 10, "hard");
  const map = byId(p);
  assert.equal(hard.questionIds.length, 10);
  assert.ok(hard.questionIds.every((id) => map.get(id)!.difficulty === "hard"));
  const recent = p.filter((_, i) => i % 2 === 0).map((x) => x.id); // half of every type × difficulty
  const fresh = drawPractice(p, 10, "mixed", recent);
  assert.equal(fresh.questionIds.filter((id) => recent.includes(id)).length, 0);
});

test("mock spread is round robin, capped by bank size", () => {
  assert.deepEqual(spread([10, 10, 10], 7), [3, 2, 2]);
  assert.deepEqual(spread([1, 10], 6), [1, 5]);
  assert.deepEqual(spread([2, 2], 10), [2, 2]);
});

test("true/false split hits the share when the banks allow", () => {
  const tf = trueFalseSplit([10, 10], [5, 5], [10, 10], 0.2);
  assert.equal(tf.reduce((a, b) => a + b, 0), 4);
  const forced = trueFalseSplit([10], [10], [3], 0); // only 3 others: at least 7 true/false
  assert.deepEqual(forced, [7]);
});

function bank(standard: string, n: number, tf: number, papers: (number | undefined)[] = []): MockBank {
  return {
    standard,
    questions: Array.from({ length: n }, (_, i) =>
      q({ id: `${standard}-m${i}`, type: i < tf ? "true_false" : "mcq", lesson: 1, paper: papers[i] }),
    ),
  };
}

test("planMock: every standard at least once, no repeats, mini when short", () => {
  const banks = [bank("ss01", 30, 6), bank("ss02", 30, 6), bank("ss03", 2, 0)];
  const plan = planMock(banks, 20, 20);
  assert.equal(plan.picks.length, 20);
  assert.equal(new Set(plan.picks.map((p) => p.id)).size, 20);
  for (const s of ["ss01", "ss02", "ss03"]) assert.ok(plan.perStandard[s] >= 1);
  assert.equal(plan.trueFalse, 4);
  assert.equal(plan.mini, false);
  const mini = planMock([bank("ss01", 5, 1)], 20, 20);
  assert.equal(mini.picks.length, 5);
  assert.equal(mini.mini, true);
});

test("planPaper uses exactly that paper's questions", () => {
  const banks = [bank("ss01", 6, 1, [1, 1, 2, 2, undefined, 1]), bank("ss02", 4, 0, [1, 2, 2, 2])];
  const plan = planPaper(banks, 1, 5);
  const ids = plan.picks.map((p) => p.id).sort();
  assert.deepEqual(ids, ["ss01-m0", "ss01-m1", "ss01-m5", "ss02-m0"]);
  assert.equal(plan.mini, true);
  assert.equal(paperQuestions(banks, 2).length, 5);
  assert.equal(planPaper(banks, 9, 5).picks.length, 0);
  for (const p of plan.picks) if (!p.id.endsWith("m0") || p.standard === "ss02") assert.ok(Array.isArray(p.order));
});
