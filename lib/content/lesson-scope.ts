/*
 * Which key points and terms belong to a lesson: those whose clause
 * references overlap the lesson's `covers`. Pure functions, used by the
 * lesson's Key points and Terms tabs.
 */

import { segmentClauses } from "./clauses";
import type { KeyPointSection, Term } from "./types";

type Range = { lo: number[]; hi: number[] };

const parts = (clause: string) => clause.split("/").map(Number);

/** -1, 0 or 1, comparing "2/1/3" with "2/4" level by level. */
function compare(a: number[], b: number[]): number {
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1;
  }
  return 0; // one is a parent of the other
}

/** "2/2–2/5" → a range; "2/1" → a single clause (and its sub-clauses). */
function toRange(ref: string): Range | null {
  const [lo, hi = lo] = ref.split("–").map((s) => s.trim());
  if (!/^\d+(\/\d+)+$/.test(lo) || !/^\d+(\/\d+)+$/.test(hi)) return null;
  return { lo: parts(lo), hi: parts(hi) };
}

function overlaps(a: Range, b: Range): boolean {
  return compare(a.lo, b.hi) <= 0 && compare(b.lo, a.hi) <= 0;
}

/** True when any of `refs` overlaps any of the lesson's numeric `covers`. */
export function matchesCovers(refs: string[], covers: string[]): boolean {
  const lesson = covers.map(toRange).filter((r): r is Range => r !== null);
  return refs
    .map(toRange)
    .some((r) => r !== null && lesson.some((l) => overlaps(r, l)));
}

/** Clause references written in a key-point section's title and points. */
function sectionRefs(section: KeyPointSection): string[] {
  return [section.title, ...section.points].flatMap((text) =>
    segmentClauses(text).flatMap((s) => (s.kind === "clauses" ? s.clauses : [])),
  );
}

/** Named covers such as "Section 1 (Scope)" match a section titled "Scope". */
function namedMatch(section: KeyPointSection, covers: string[]): boolean {
  const title = section.title.replace(/\s*\(.*\)\s*$/, "").trim().toLowerCase();
  return covers.some((c) => {
    const inner = /\(([^)]+)\)/.exec(c)?.[1] ?? c;
    return inner.trim().toLowerCase() === title;
  });
}

export function keyPointsForLesson(sections: KeyPointSection[], covers: string[]) {
  return sections.filter((s) => matchesCovers(sectionRefs(s), covers) || namedMatch(s, covers));
}

export function termsForLesson(terms: Term[], covers: string[]) {
  return terms.filter((t) => matchesCovers(t.clauses, covers));
}
