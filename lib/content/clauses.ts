/*
 * Finds clause references such as "(2/1/1)", "(2/7/2, 2/7/3)" or
 * "(clauses 2/2 to 2/5)" in a sentence, so they can be shown as chips.
 * Pure functions: safe to use on the server or in the browser.
 */

const REF = String.raw`\d+(?:\/\d+)+`;
const PAREN = new RegExp(
  String.raw`\s*\((?:clauses?\s+)?(${REF}(?:\s*(?:,|to|and|–)\s*${REF})*)\)`,
  "g",
);

export type ClauseSegment =
  | { kind: "text"; value: string }
  | { kind: "clauses"; clauses: string[] };

/** Splits "2/2 to 2/5, 2/7" into ["2/2–2/5", "2/7"]. */
export function splitClauseList(list: string): string[] {
  return list
    .split(/\s*(?:,|and)\s*/)
    .map((c) => c.replace(/\s*to\s*/, "–").trim())
    .filter(Boolean);
}

export function segmentClauses(text: string): ClauseSegment[] {
  const out: ClauseSegment[] = [];
  let last = 0;
  for (const match of text.matchAll(PAREN)) {
    const start = match.index ?? 0;
    if (start > last) out.push({ kind: "text", value: text.slice(last, start) });
    out.push({ kind: "clauses", clauses: splitClauseList(match[1]) });
    last = start + match[0].length;
  }
  if (last < text.length) out.push({ kind: "text", value: text.slice(last) });

  // "constructive (2/1/1)." reads better as "constructive. [2/1/1]".
  for (let i = 1; i < out.length; i++) {
    const prev = out[i - 1];
    const seg = out[i];
    const before = out[i - 2];
    if (prev.kind === "clauses" && seg.kind === "text" && before?.kind === "text") {
      const punct = /^[.;:,]/.exec(seg.value);
      if (punct) {
        before.value += punct[0];
        seg.value = seg.value.slice(1);
      }
    }
  }
  return out.filter((s) => s.kind !== "text" || s.value !== "");
}
