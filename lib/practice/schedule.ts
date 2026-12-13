/*
 * The review schedule (a simple Leitner system). Pure functions, so they
 * are easy to test and safe anywhere.
 *
 * Correct (or Good) moves an item up one box, Easy up two, and a wrong
 * answer (or Again) back to box 1. The next due date is today plus the
 * new box's interval.
 */

import { addDays } from "@/lib/profile/dates";

import { BOX_INTERVALS, FIRST_BOX, LAST_BOX } from "./settings";

export type ReviewResult = "correct" | "wrong" | "again" | "good" | "easy";

export function nextBox(box: number, result: ReviewResult): number {
  // Box 0 is a card seen for the first time (flashcards).
  const current = Math.min(Math.max(Math.round(box) || 0, 0), LAST_BOX);
  if (result === "wrong" || result === "again") return FIRST_BOX;
  const step = result === "easy" ? 2 : 1;
  return Math.max(Math.min(current + step, LAST_BOX), FIRST_BOX);
}

/** The date ("YYYY-MM-DD") an item in `box` is next due, from `today`. */
export function dueOn(today: string, box: number): string {
  return addDays(today, BOX_INTERVALS[box] ?? BOX_INTERVALS[FIRST_BOX]);
}

/** Both at once: where the item goes after `result`, and when it is due. */
export function schedule(today: string, box: number, result: ReviewResult): { box: number; dueOn: string } {
  const next = nextBox(box, result);
  return { box: next, dueOn: dueOn(today, next) };
}
