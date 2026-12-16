#!/usr/bin/env node
// Content quality checks for one StudyHub standard (method v5).
// Usage:
//   node scripts/check-content-quality.mjs content/ss18-… [--pdf-text /tmp/ss18.txt] [--which-clause-max 2]
// Reads only. Exits 1 if any check fails, so a session can't miss it.
// The PDF text file (from `pdftotext`) must stay outside the repository.

import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, basename } from "node:path";
import { parse } from "yaml";

const args = process.argv.slice(2);
const dir = args.find((a) => !a.startsWith("--") && !/^\d+$/.test(a) && a !== argVal("--pdf-text"));
if (!dir || !existsSync(dir)) {
  console.error("Usage: node scripts/check-content-quality.mjs content/ssNN-… [--pdf-text file] [--which-clause-max N]");
  process.exit(2);
}
const pdfText = argVal("--pdf-text");
const whichClauseMax = Number(argVal("--which-clause-max") ?? 2);

const LIMITS = {
  longestShare: 0.35, // correct option strictly longest, 4-option mcq/scenario
  similar: 0.6, // near-duplicate threshold (word-bigram Dice)
  difficulty: { easy: 0.3, medium: 0.4, hard: 0.3 },
  difficultyTolerance: 0.1,
  trueShare: [0.35, 0.65],
  cardWords: 300,
  workedExampleWords: 350,
  lessonWords: 2200, // prose outside checkpoints, tables and diagrams
  checkpointKinds: 3,
  firstPositionShare: 0.5,
  perPaper: 2,
  overlapWords: 8, // shared run of words with the PDF
  mockTrueFalse: [0.1, 0.35], // exam style: about 20%
};
// Options that point at other options ("All of the above", "(a) and (b)").
const COMBINED = /\b(all|none) of the (above|mentioned)\b|\(\s*[a-d]\s*\)\s*(and|\+|or|with)\s*\(\s*[a-d]\s*\)|\b(both|options?) [a-d] (and|or) [a-d]\b|^\s*[a-d]\.? (and|\+) [a-d]\.?\s*$/i;

const fails = [];
const notes = [];
const fail = (where, msg) => fails.push(`✗ ${where}: ${msg}`);
const note = (where, msg) => notes.push(`· ${where}: ${msg}`);

function argVal(name) {
  const i = process.argv.indexOf(name);
  return i > -1 ? process.argv[i + 1] : undefined;
}
const words = (s) => (String(s ?? "").toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? []);
function dice(a, b) {
  const grams = (s) => {
    const w = words(s);
    const m = new Map();
    for (let i = 0; i < w.length - 1; i++) {
      const g = w[i] + " " + w[i + 1];
      m.set(g, (m.get(g) ?? 0) + 1);
    }
    return m;
  };
  const A = grams(a), B = grams(b);
  let inter = 0, total = 0;
  for (const [g, n] of A) { inter += Math.min(n, B.get(g) ?? 0); total += n; }
  for (const n of B.values()) total += n;
  return total ? (2 * inter) / total : 0;
}
const pct = (x) => `${Math.round(x * 100)}%`;
const qText = (q) => [q.scenario, q.question ?? q.prompt].filter(Boolean).join(" ");

// ---------- Lessons and checkpoints ----------
const lessonFiles = readdirSync(dir).filter((f) => /^lesson-\d+\.md$/.test(f)).sort();
const checkpoints = []; // {lesson, text}
for (const f of lessonFiles) {
  const src = readFileSync(join(dir, f), "utf8");
  const body = src.replace(/^---[\s\S]*?\n---\n/, "");
  const cards = body.split(/<!-- card: (\w+) -->/).slice(1);
  let lessonWords = 0;
  const kinds = new Set();
  let firstPos = 0, mcqs = 0, hasWorked = false, explained = false;
  for (let i = 0; i < cards.length; i += 2) {
    const type = cards[i];
    const text = cards[i + 1];
    const prose = text.replace(/```[\s\S]*?```/g, "").replace(/^\|.*\|$/gm, "");
    const n = words(prose).length;
    if (type !== "checkpoint") lessonWords += n;
    const heading = (text.match(/^## (.+)$/m) ?? [])[1] ?? `card ${i / 2 + 1}`;
    if (type === "content") {
      const worked = /^worked example/i.test(heading);
      if (worked) hasWorked = true;
      const max = worked ? LIMITS.workedExampleWords : LIMITS.cardWords;
      if (n > max) fail(`${f} · "${heading}"`, `${n} words (limit ${max}); split it`);
    }
    for (const block of text.matchAll(/```checkpoint\n([\s\S]*?)```/g)) {
      let cp;
      try { cp = parse(block[1]); } catch (e) { fail(f, `checkpoint YAML does not parse: ${e.message}`); continue; }
      const kind = cp.type ?? "mcq";
      kinds.add(kind);
      checkpoints.push({ lesson: f, text: qText(cp) });
      if (hasWorked && kind === "short_answer") explained = true;
      const refs = String(cp.scenario ?? "").match(/\b\d+\/\d+(?:\/\d+)*\b/g) ?? [];
      if (refs.length >= 3)
        fail(`${f} · "${heading}"`, `a checkpoint case lists ${refs.length} clause numbers; it shows as one paragraph, so give the steps briefly in words`);
      if ((kind === "mcq" || kind === "scenario") && Array.isArray(cp.options) && cp.options.length >= 3) {
        mcqs++;
        if (cp.options[0]?.correct) firstPos++;
      }
    }
  }
  if (hasWorked && !explained) fail(f, 'no "explain why" short_answer checkpoint after the worked example');
  if (lessonWords > LIMITS.lessonWords) fail(f, `${lessonWords} words outside checkpoints (budget ${LIMITS.lessonWords})`);
  if (kinds.size < LIMITS.checkpointKinds) fail(f, `only ${kinds.size} checkpoint kind(s) (${[...kinds].join(", ") || "none"}); need ${LIMITS.checkpointKinds}`);
  if (mcqs >= 4 && firstPos / mcqs > LIMITS.firstPositionShare)
    fail(f, `correct checkpoint option is first in ${firstPos}/${mcqs}; checkpoints are not shuffled, so vary the position`);
  note(f, `${lessonWords} words, ${kinds.size} checkpoint kinds${hasWorked ? ", worked example ✓" : ""}`);
}

// ---------- Question banks ----------
const qdir = join(dir, "questions");
const quiz = []; // all lesson-bank questions
const banks = existsSync(qdir) ? readdirSync(qdir).filter((f) => f.endsWith(".yaml")).sort() : [];
for (const f of banks) {
  const y = parse(readFileSync(join(qdir, f), "utf8"));
  const qs = y?.questions ?? [];
  const where = `questions/${f}`;
  const isMock = f === "mock.yaml";
  if (!isMock) quiz.push(...qs.map((q) => ({ ...q, file: f })));

  // Correct option strictly longest (4-option mcq/scenario only).
  let multi = 0, longest = 0;
  for (const q of qs) {
    if (!["mcq", "scenario"].includes(q.type) || q.options?.length !== 4) continue;
    multi++;
    const lens = q.options.map((o) => String(o.text).length);
    const c = q.options.findIndex((o) => o.correct);
    if (lens[c] > Math.max(...lens.filter((_, i) => i !== c))) longest++;
  }
  if (multi && longest / multi > LIMITS.longestShare)
    fail(where, `correct option is the longest in ${longest}/${multi} (${pct(longest / multi)}; limit ${pct(LIMITS.longestShare)})`);

  // Difficulty mix.
  const counts = { easy: 0, medium: 0, hard: 0 };
  for (const q of qs) if (counts[q.difficulty] !== undefined) counts[q.difficulty]++;
  const total = counts.easy + counts.medium + counts.hard;
  if (total && !isMock) {
    for (const [lvl, target] of Object.entries(LIMITS.difficulty)) {
      const share = counts[lvl] / total;
      if (Math.abs(share - target) > LIMITS.difficultyTolerance)
        fail(where, `${lvl} ${pct(share)} (target about ${pct(target)})`);
    }
  }

  // True/false balance.
  const tf = qs.filter((q) => q.type === "true_false");
  if (tf.length >= 4) {
    const t = tf.filter((q) => q.answer === true).length / tf.length;
    if (t < LIMITS.trueShare[0] || t > LIMITS.trueShare[1]) fail(where, `true/false answers ${pct(t)} true`);
  }

  // Clause-number questions.
  const wc = qs.filter((q) => q.type === "which_clause").length;
  if (!isMock && wc > whichClauseMax) fail(where, `${wc} which_clause questions (max ${whichClauseMax})`);

  // Mock papers.
  if (isMock) {
    const per = {};
    for (const q of qs) if (q.paper) per[q.paper] = (per[q.paper] ?? 0) + 1;
    for (const [p, n] of Object.entries(per)) if (n > LIMITS.perPaper) fail(where, `paper ${p} has ${n} questions from this standard (max ${LIMITS.perPaper})`);
    const papers = Object.keys(per).length;
    if (qs.length >= 10 && papers < 10) fail(where, `questions sit on only ${papers} of the 10 papers`);
    // Exam style: about 80% mcq / 20% true_false, no clause numbers, some combined options.
    if (qs.length >= 10) {
      const tfShare = qs.filter((q) => q.type === "true_false").length / qs.length;
      if (tfShare < LIMITS.mockTrueFalse[0] || tfShare > LIMITS.mockTrueFalse[1])
        fail(where, `true/false is ${pct(tfShare)} of the mock bank (exam style: about 20%)`);
      const combined = qs.filter((q) => q.options?.some((o) => COMBINED.test(String(o.text))));
      if (combined.length === 0) fail(where, "no combined-option questions (exam style: 2–3, such as \"All of the above\")");
      const combinedRight = combined.filter((q) => q.options.some((o) => o.correct && COMBINED.test(String(o.text)))).length;
      if (combined.length >= 2 && combinedRight === combined.length)
        fail(where, `the combined option is correct in all ${combined.length} combined-option questions; make it wrong in some`);
    }
    if (wc) fail(where, `${wc} which_clause question(s); the exam never asks clause numbers`);
    const noPaper = qs.filter((q) => !q.paper).length;
    if (noPaper) note(where, `${noPaper} question(s) without a paper (mixed mock only)`);
  }
  note(where, `${qs.length} questions; easy/medium/hard ${counts.easy}/${counts.medium}/${counts.hard}; which_clause ${wc}`);
}

// ---------- Near-duplicates ----------
const mock = banks.includes("mock.yaml") ? parse(readFileSync(join(qdir, "mock.yaml"), "utf8"))?.questions ?? [] : [];
function dupes(list, pool, label) {
  for (const a of list) {
    let best = 0, match = null;
    for (const b of pool) {
      const s = dice(a.text, b.text);
      if (s > best) { best = s; match = b; }
    }
    if (best > LIMITS.similar) fail(label, `${a.id} is ${pct(best)} similar to ${match.id}: give it a new situation`);
  }
}
const quizItems = quiz.map((q) => ({ id: q.id, text: q.prompt }));
dupes(quizItems, checkpoints.map((c) => ({ id: `${c.lesson} checkpoint`, text: c.text })), "quiz ≈ checkpoint");
dupes(mock.map((q) => ({ id: q.id, text: q.prompt })), quizItems, "mock ≈ quiz");

// ---------- Overlap with the PDF (optional) ----------
if (pdfText) {
  const pdfWords = words(readFileSync(pdfText, "utf8"));
  const k = LIMITS.overlapWords;
  const shingles = new Set();
  for (let i = 0; i + k <= pdfWords.length; i++) shingles.add(pdfWords.slice(i, i + k).join(" "));
  const files = [...lessonFiles, "key-points.md"].filter((f) => existsSync(join(dir, f)));
  for (const f of files) {
    const src = readFileSync(join(dir, f), "utf8").replace(/```[\s\S]*?```/g, "");
    for (const sentence of src.split(/(?<=[.!?])\s+|\n+/)) {
      const w = words(sentence);
      for (let i = 0; i + k <= w.length; i++) {
        if (shingles.has(w.slice(i, i + k).join(" "))) {
          fail(`${f} overlap`, `"${sentence.trim().slice(0, 80)}…" shares ${k}+ words in a row with the PDF; rewrite it`);
          break;
        }
      }
    }
  }
}

// ---------- Report ----------
console.log(`Content quality: ${basename(dir)}\n`);
for (const n of notes) console.log(n);
console.log("");
if (fails.length) {
  for (const f of fails) console.log(f);
  console.log(`\n${fails.length} problem(s). Fix them, then run the check again.`);
  process.exit(1);
}
console.log("All checks passed.");
