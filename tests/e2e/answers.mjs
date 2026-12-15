// Answer-leak check and quiz helper. Run with the test loader so it can
// read the real question banks (server code):
//   node --conditions=react-server --import ./scripts/test-loader.mjs tests/e2e/answers.mjs
import { getMockQuestions, getQuestions } from "../../lib/learning/questions.ts";
import { getAllLessons, getAllStandards } from "../../lib/content/load.ts";

/** Every question of every published standard (lesson pools and mock). */
export function allQuestions() {
  const out = [];
  for (const s of getAllStandards().filter((x) => x.status === "published")) {
    getAllLessons(s.slug).forEach((_, i) => out.push(...getQuestions(s.slug, i + 1).map((q) => ({ ...q, standard: s.slug, lesson: q.lesson ?? i + 1 }))));
    out.push(...getMockQuestions(s.slug).map((q) => ({ ...q, standard: s.slug, mock: true })));
  }
  return out;
}

const norm = (t) => String(t).replace(/\s+/g, " ").trim();

/** Strings that must never reach the browser before the student answers. */
export function secretsOf(questions) {
  const secrets = new Set();
  for (const q of questions) {
    if (norm(q.explanation).length > 30) secrets.add(norm(q.explanation).slice(0, 60));
    for (const o of q.options ?? []) if (o.why && norm(o.why).length > 30) secrets.add(norm(o.why).slice(0, 60));
  }
  // Drop snippets that are also shown on purpose (a prompt or an option).
  const shown = questions.flatMap((q) => [q.prompt, ...(q.options ?? []).map((o) => o.text)]).map(norm).join(" | ");
  return [...secrets].filter((s) => !shown.includes(s));
}

/** Finds leaks in a blob of text (HTML, RSC payload, JSON). */
export function leaksIn(text, secrets) {
  const flat = norm(text.replace(/\\n/g, " ").replace(/\\"/g, '"').replace(/\\u0026/g, "&"));
  const found = secrets.filter((s) => flat.includes(s)).map((s) => `explanation/why text: "${s.slice(0, 50)}…"`);
  for (const pattern of [/"correct"\s*:\s*true/, /"correctIndex"\s*:/, /"isCorrect"\s*:/, /"answer"\s*:\s*(true|false)/])
    if (pattern.test(flat)) found.push(`pattern ${pattern}`);
  return found;
}

/** The pool question shown on screen, matched by its prompt. */
export function findShown(questions, prompt) {
  const p = norm(prompt);
  // Exact, else by prefix (the page may add "…" to a prompt that ends mid-sentence).
  return questions.find((q) => norm(q.prompt) === p) ?? questions.find((q) => p.startsWith(norm(q.prompt)) || norm(q.prompt).startsWith(p)) ?? null;
}

/** Option index to click: the right one, or a wrong one when `wrong`. */
export function choice(q, optionTexts, wrong = false) {
  if (q.type === "true_false") return (q.answer === true) !== wrong ? 0 : 1;
  const texts = optionTexts.map(norm);
  const right = texts.findIndex((t) => q.options.some((o) => o.correct && norm(o.text) === t));
  if (right < 0) throw new Error(`no shown option matches the right answer of ${q.id}: ${JSON.stringify(texts)}`);
  if (!wrong) return right;
  return texts.findIndex((_, i) => i !== right);
}
