import { test } from "node:test";
import assert from "node:assert/strict";
import type { Heading } from "mdast";
import { fromMarkdown } from "mdast-util-from-markdown";

import { checkContents } from "@/lib/content/contents";
import { getAllLessons, getAllStandards, isVisibleToStudents } from "@/lib/content/load";
import { headingIds } from "@/lib/content/markdown";
import { checkQuestionBanks, getMockQuestions, getQuestions, type Question } from "@/lib/learning/questions";
import { needsFixedOrder } from "@/lib/learning/option-order";

/*
 * The real content: every published standard's question banks and
 * Contents must pass the same checks the build runs, plus a few more.
 */

const published = getAllStandards().filter((s) => isVisibleToStudents(s.status));

test("there is published content to check", () => {
  assert.ok(published.length > 0);
});

test("the build's own content checks pass", () => {
  assert.doesNotThrow(() => checkQuestionBanks());
  assert.doesNotThrow(() => checkContents());
});

function problemsOf(q: Question, lessonHeadings: Set<string> | null): string[] {
  const out: string[] = [];
  if (q.type === "true_false") {
    if (typeof q.answer !== "boolean") out.push("true/false without a boolean answer");
  } else {
    if (q.options.length !== 4) out.push(`${q.options.length} options (needs 4)`);
    const correct = q.options.filter((o) => o.correct === true).length;
    if (correct !== 1) out.push(`${correct} correct options (needs exactly 1)`);
    if (q.options.some((o) => !o.text?.trim())) out.push("an empty option");
    if (new Set(q.options.map((o) => o.text.trim().toLowerCase())).size !== q.options.length) out.push("two options with the same text");
    if (q.shuffleOptions && needsFixedOrder(q.options)) out.push("options refer to each other without shuffle_options: false");
  }
  if (!q.prompt.trim()) out.push("no prompt");
  if (!q.explanation.trim()) out.push("no explanation");
  if (!q.clause.trim()) out.push("no clause");
  if (!q.sectionHeading) out.push(`section "${q.section}" is not in the file's sections: map`);
  else if (lessonHeadings && !lessonHeadings.has(q.sectionHeading)) out.push(`re-read link #${q.sectionHeading} is not a heading in the lesson`);
  return out;
}

function headingsOf(body: string): Set<string> {
  const tree = fromMarkdown(body);
  return new Set(headingIds(tree.children.filter((n): n is Heading => n.type === "heading")));
}

test("every question has one right answer and a working re-read link", () => {
  const problems: string[] = [];
  for (const standard of published) {
    const lessons = getAllLessons(standard.slug);
    const headings = lessons.map((l) => headingsOf(l.body));
    const ids = new Set<string>();
    lessons.forEach((_, i) => {
      const pool = getQuestions(standard.slug, i + 1);
      if (pool.length === 0) problems.push(`${standard.label} lesson ${i + 1}: no quiz questions`);
      for (const q of pool) {
        if (ids.has(q.id)) problems.push(`${standard.label} ${q.id}: duplicate id`);
        ids.add(q.id);
        for (const p of problemsOf(q, headings[i])) problems.push(`${standard.label} lesson ${i + 1} ${q.id}: ${p}`);
      }
    });
    for (const q of getMockQuestions(standard.slug)) {
      const lessonHeadings = q.lesson ? headings[q.lesson - 1] ?? null : null;
      if (!q.lesson || !lessonHeadings) problems.push(`${standard.label} mock ${q.id}: no valid lesson`);
      for (const p of problemsOf(q, lessonHeadings)) problems.push(`${standard.label} mock ${q.id}: ${p}`);
    }
  }
  assert.deepEqual(problems, []);
});

test("expressions: unique ids, a meaning, and search words that really occur in a lesson", async () => {
  const { getExpressions, getTerms, getLessons } = await import("@/lib/content/load");
  const { readFileSync, readdirSync } = await import("node:fs");
  const expressions = getExpressions();
  assert.ok(expressions.length > 0);
  const ids = new Set<string>();
  const lessonText = published
    .flatMap((s) => {
      const dir = readdirSync("content").find((d) => d.startsWith(`${s.slug}-`))!;
      return getLessons(s.slug).map((_, i) => readFileSync(`content/${dir}/lesson-${String(i + 1).padStart(2, "0")}.md`, "utf8"));
    })
    .join("\n")
    .toLowerCase();
  const termWords = new Set(published.flatMap((s) => getTerms(s.slug).flatMap((t) => t.search.map((w) => w.toLowerCase()))));
  for (const e of expressions) {
    assert.ok(!ids.has(e.id), `duplicate expression id ${e.id}`);
    ids.add(e.id);
    assert.ok(e.term && e.meaning, `expression ${e.id} needs a phrase and a meaning`);
    const words = e.search.filter((w) => w.length >= 4);
    assert.ok(words.length > 0, `expression ${e.id} has no search word of 4+ letters`);
    assert.ok(words.some((w) => lessonText.includes(w.toLowerCase())), `expression ${e.id} is not used in any published lesson`);
    for (const w of words) assert.ok(!termWords.has(w.toLowerCase()), `expression ${e.id}: "${w}" is already a term's search word`);
  }
});

test("study helper: a card's context is its own lesson text, with the question in the message", async () => {
  const { cardContext } = await import("@/lib/ai/helper");
  const { helperMessage, HELPER_RULES } = await import("@/lib/ai/prompt");
  const { getLessons } = await import("@/lib/content/load");
  const slug = published[0].slug;
  const lesson = getLessons(slug)[0];
  const card = lesson.cards.find((c) => c.type === "content")!;
  const ctx = cardContext(slug, 1, card.key);
  assert.ok(ctx, "card context found");
  assert.ok(ctx.cardText.length > 50);
  assert.ok(!ctx.cardText.includes("<!-- card:"), "no card markers");
  assert.equal(cardContext(slug, 1, "no-such-card"), null);
  assert.equal(cardContext("no-such-standard", 1, card.key), null);
  const message = helperMessage({ ...ctx, question: "What does this mean?" });
  assert.ok(message.includes("What does this mean?") && message.includes(ctx.cardTitle));
  assert.match(HELPER_RULES, /do not give the letter or the answer/);
});
