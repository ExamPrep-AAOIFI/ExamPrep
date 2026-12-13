/*
 * A small line diff for the "before / after" view of an edit. Content
 * files are a few hundred lines, so a plain LCS table is fast enough.
 */

export type DiffLine = { kind: "same" | "add" | "del"; text: string; old?: number; new?: number };
export type DiffHunk = { lines: DiffLine[] };

export function lineDiff(before: string, after: string): DiffLine[] {
  const a = before.split("\n");
  const b = after.split("\n");
  // Trim the common start and end first: most edits touch a few lines.
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }
  const x = a.slice(start, endA);
  const y = b.slice(start, endB);
  const table: number[][] = Array.from({ length: x.length + 1 }, () => new Array(y.length + 1).fill(0));
  for (let i = x.length - 1; i >= 0; i--) {
    for (let j = y.length - 1; j >= 0; j--) {
      table[i][j] = x[i] === y[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const out: DiffLine[] = a.slice(0, start).map((text, i) => ({ kind: "same", text, old: i + 1, new: i + 1 }));
  let i = 0;
  let j = 0;
  while (i < x.length || j < y.length) {
    if (i < x.length && j < y.length && x[i] === y[j]) {
      out.push({ kind: "same", text: x[i], old: start + i + 1, new: start + j + 1 });
      i++;
      j++;
    } else if (i < x.length && (j >= y.length || table[i + 1][j] >= table[i][j + 1])) {
      // Removed lines first, then the lines that replace them.
      out.push({ kind: "del", text: x[i], old: start + i + 1 });
      i++;
    } else {
      out.push({ kind: "add", text: y[j], new: start + j + 1 });
      j++;
    }
  }
  a.slice(endA).forEach((text, k) => out.push({ kind: "same", text, old: endA + k + 1, new: endB + k + 1 }));
  return out;
}

/** The changed lines with `context` unchanged lines around them, in hunks. */
export function diffHunks(before: string, after: string, context = 3): DiffHunk[] {
  const lines = lineDiff(before, after);
  const keep = new Array(lines.length).fill(false);
  lines.forEach((l, i) => {
    if (l.kind === "same") return;
    for (let k = Math.max(0, i - context); k <= Math.min(lines.length - 1, i + context); k++) keep[k] = true;
  });
  const hunks: DiffHunk[] = [];
  let current: DiffLine[] | null = null;
  lines.forEach((l, i) => {
    if (keep[i]) {
      if (!current) {
        current = [];
        hunks.push({ lines: current });
      }
      current.push(l);
    } else {
      current = null;
    }
  });
  return hunks;
}
