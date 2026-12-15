import { test } from "node:test";
import assert from "node:assert/strict";

import { dueOn, nextBox, schedule } from "@/lib/practice/schedule";
import { BOX_INTERVALS, FIRST_BOX, LAST_BOX } from "@/lib/practice/settings";

test("right moves up one box, easy two, wrong/again back to box 1", () => {
  assert.equal(nextBox(1, "correct"), 2);
  assert.equal(nextBox(2, "good"), 3);
  assert.equal(nextBox(2, "easy"), 4);
  assert.equal(nextBox(4, "wrong"), FIRST_BOX);
  assert.equal(nextBox(5, "again"), FIRST_BOX);
});

test("boxes stay within 1..5, new cards start from box 0", () => {
  assert.equal(nextBox(LAST_BOX, "easy"), LAST_BOX);
  assert.equal(nextBox(0, "good"), 1);
  assert.equal(nextBox(0, "easy"), 2);
  assert.equal(nextBox(-3, "correct"), 1);
  assert.equal(nextBox(99, "correct"), LAST_BOX);
  assert.equal(nextBox(Number.NaN, "correct"), 1);
});

test("due dates follow the box intervals 1/3/7/14/30", () => {
  assert.deepEqual(BOX_INTERVALS, { 1: 1, 2: 3, 3: 7, 4: 14, 5: 30 });
  assert.equal(dueOn("2026-12-14", 1), "2026-12-15");
  assert.equal(dueOn("2026-12-14", 5), "2027-01-13");
  assert.deepEqual(schedule("2026-12-14", 2, "correct"), { box: 3, dueOn: "2026-12-21" });
  assert.deepEqual(schedule("2026-12-14", 3, "wrong"), { box: 1, dueOn: "2026-12-15" });
});

test("today's review tops up due items with new flashcards, up to the size", async () => {
  const { withNewCards, todaysReviewSize } = await import("@/lib/practice/today");
  const card = (id: string, box: number) => ({ standard: "ss01", id, term: id, meaning: "m", clauses: [], href: "#", box, due: true });
  const due = [{ kind: "term" as const, key: "term:ss01:a", standard: "ss01", box: 2, card: card("a", 2) }];
  const deck = [card("a", 0), card("b", 0), card("c", 3), card("d", 0), card("e", 0)];
  const out = withNewCards(due, deck, 3);
  assert.deepEqual(out.map((i) => i.key), ["term:ss01:a", "term:ss01:b", "term:ss01:d"]);
  assert.equal(withNewCards(due, deck, 1).length, 1);
  assert.equal(todaysReviewSize(4, 10, 10), 10);
  assert.equal(todaysReviewSize(0, 0, 10), 0);
});
