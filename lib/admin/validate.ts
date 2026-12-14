import { parse as parseYaml, parseDocument } from "yaml";

import { CARD_MARKER, CARD_TYPES, parseCheckpoint } from "@/lib/content/cards";
import { parseDiagram } from "@/lib/content/diagram";
import { FIXED_ORDER_MESSAGE, needsFixedOrder } from "@/lib/learning/option-order";

import { DIFFICULTIES, QUESTION_TYPES, type QuestionFields, type TermFields } from "./content-files";

/*
 * Checks run before an edit is submitted: in the browser as the editor
 * types, and again on the server (which also re-reads the whole file).
 * Errors block submitting; warnings are shown but allowed.
 */

export type Check = { errors: string[]; warnings: string[] };

const ok = (): Check => ({ errors: [], warnings: [] });

/** A clause reference such as "2/1/3", "Section 1" or "Appendix A". */
const CLAUSE_REF = /\b\d+(?:\/\d+)+\b|\b(?:Section|Appendix|Preface|Adoption|Clause)\b/i;

/** Fenced ```checkpoint blocks in a card. */
function checkpointBlocks(text: string): string[] {
  return [...text.matchAll(/^```checkpoint[ \t]*\r?\n([\s\S]*?)^```[ \t]*$/gm)].map((m) => m[1]);
}

export function validateCheckpoint(source: string, n: number): string[] {
  const label = `Checkpoint ${n}`;
  let raw: unknown;
  try {
    raw = parseYaml(source);
  } catch (e) {
    return [`${label}: the YAML is not valid (${(e as Error).message.split("\n")[0]}).`];
  }
  if (!raw || typeof raw !== "object") return [`${label}: expected a question and its answer.`];
  const r = raw as Record<string, unknown>;
  const type = typeof r.type === "string" ? r.type : "mcq";
  const errors: string[] = [];
  if (!["mcq", "scenario", "true_false", "fill_blank", "matching", "short_answer"].includes(type)) {
    return [`${label}: unknown type “${type}” (use mcq, scenario, true_false, fill_blank, matching or short_answer).`];
  }
  if (typeof r.question !== "string" || !r.question.trim()) errors.push(`${label}: write the question.`);
  if (type === "true_false" && typeof r.answer !== "boolean") errors.push(`${label}: add answer: true or answer: false.`);
  if (type === "matching") {
    const pairs = Array.isArray(r.pairs) ? r.pairs.length : 0;
    if (pairs < 2 || pairs > 6) errors.push(`${label}: needs 2 to 6 pairs (has ${pairs}).`);
  }
  if (type === "short_answer" && !(typeof r.model_answer === "string" && r.model_answer.trim())) {
    errors.push(`${label}: write the model_answer.`);
  }
  if (["mcq", "scenario", "fill_blank"].includes(type)) {
    const options = Array.isArray(r.options) ? (r.options as Record<string, unknown>[]) : [];
    if (options.length < 2 || options.length > 6) errors.push(`${label}: needs 2 to 6 options (has ${options.length}).`);
    if (options.some((o) => !o || typeof o.text !== "string" || !o.text.trim())) errors.push(`${label}: every option needs text.`);
    const correct = options.filter((o) => o?.correct === true).length;
    if (correct !== 1) errors.push(`${label}: exactly one option must be correct (has ${correct}).`);
    if (type === "fill_blank" && typeof r.question === "string" && !r.question.includes("___")) {
      errors.push(`${label}: put ___ where the blank goes.`);
    }
  }
  if (type !== "short_answer" && (typeof r.explanation !== "string" || !r.explanation.trim())) {
    errors.push(`${label}: write the explanation.`);
  }
  if (errors.length === 0 && !parseCheckpoint(source)) errors.push(`${label}: this checkpoint can't be shown; check its fields.`);
  return errors;
}

/** Fenced ```diagram blocks in a card. */
function diagramBlocks(text: string): string[] {
  return [...text.matchAll(/^```diagram[ \t]*\r?\n([\s\S]*?)^```[ \t]*$/gm)].map((m) => m[1]);
}

/** One lesson card: its marker, headings, checkpoints and fences. */
export function validateCard(text: string): Check {
  const check = ok();
  const lines = text.split(/\r?\n/);
  const first = lines.find((l) => l.trim() !== "")?.trim() ?? "";
  const marker = CARD_MARKER.exec(first);
  if (!marker) {
    check.errors.push("The card must start with its marker line, for example <!-- card: content -->.");
  } else if (!(CARD_TYPES as readonly string[]).includes(marker[1])) {
    check.errors.push(`Unknown card type “${marker[1]}”. Use one of: ${CARD_TYPES.join(", ")}.`);
  }
  const markers = lines.filter((l) => /^<!--\s*card:/.test(l.trim()));
  if (markers.length > 1) {
    check.errors.push("One card at a time: remove the extra card marker (edit the other card separately).");
  }
  if (lines.filter((l) => /^```/.test(l.trim())).length % 2 !== 0) {
    check.errors.push("A ``` code fence is not closed.");
  }
  const type = marker?.[1];
  const blocks = checkpointBlocks(text);
  if (type === "checkpoint" && blocks.length === 0) {
    check.errors.push("A checkpoint card needs a ```checkpoint block.");
  }
  blocks.forEach((b, i) => check.errors.push(...validateCheckpoint(b, i + 1)));
  diagramBlocks(text).forEach((b, i) => {
    if (!parseDiagram(b)) check.errors.push(`Diagram ${i + 1}: needs type flow (2–7 steps) or compare (2–3 columns with items).`);
  });
  if (type === "content") {
    if (!/^##\s+\S/m.test(text)) check.errors.push("A content card starts with a ## heading.");
    if (!CLAUSE_REF.test(text)) check.warnings.push("No clause reference found (for example “SS 1, clause 2/1/3”).");
  }
  if (/^#\s/m.test(text)) check.warnings.push("Use ## or ### headings inside a lesson (the lesson title is the only #).");
  return check;
}

/** Lesson front matter (the YAML between the --- lines). */
export function validateFrontMatter(yaml: string): Check {
  const check = ok();
  const doc = parseDocument(yaml);
  if (doc.errors.length) {
    check.errors.push(`The YAML is not valid: ${doc.errors[0].message.split("\n")[0]}`);
    return check;
  }
  const raw = doc.toJS() as Record<string, unknown> | null;
  if (!raw || typeof raw !== "object") {
    check.errors.push("The front matter must be YAML keys (id, title, status, …).");
    return check;
  }
  for (const key of ["id", "standard", "title"]) {
    if (typeof raw[key] !== "string" || !String(raw[key]).trim()) check.errors.push(`“${key}” is missing.`);
  }
  if (!Number.isInteger(Number(raw.order))) check.errors.push("“order” must be a whole number.");
  if (!["draft", "in_review", "approved", "published"].includes(String(raw.status))) {
    check.errors.push("“status” must be draft, in_review, approved or published.");
  }
  if (!Array.isArray(raw.covers) || raw.covers.length === 0) check.errors.push("“covers” must list the clauses.");
  if (raw.goals != null && !Array.isArray(raw.goals)) check.errors.push("“goals” must be a list.");
  return check;
}

/** One key-points section: a ## title and bullet points. */
export function validateKeyPointSection(text: string): Check {
  const check = ok();
  const headings = text.match(/^##\s+.+$/gm) ?? [];
  if (!/^\s*##\s+\S/.test(text)) check.errors.push("The section starts with a ## title.");
  if (headings.length > 1) check.errors.push("One section at a time: remove the extra ## title.");
  if (!/^[-*]\s+\S/m.test(text)) check.errors.push("Add at least one bullet point (a line starting with “- ”).");
  if (!CLAUSE_REF.test(text)) check.warnings.push("No clause reference found (for example “(2/1/3)”).");
  return check;
}

export function validateTerm(t: TermFields): Check {
  const check = ok();
  if (!t.term.trim()) check.errors.push("Write the term.");
  if (!t.meaning.trim()) check.errors.push("Write the meaning.");
  if (t.category !== "arabic" && t.category !== "finance") check.errors.push("Choose Arabic or finance.");
  if (t.category === "arabic" && !t.arabic.trim()) check.warnings.push("Arabic terms usually show the Arabic spelling.");
  if (t.term.length > 120 || t.meaning.length > 1000) check.errors.push("Keep the term under 120 and the meaning under 1000 characters.");
  return check;
}

export function validateQuestion(
  q: QuestionFields,
  sections: string[] = [],
  /** Mock questions (questions/mock.yaml): how many lessons the standard has. */
  mock?: { lessonCount: number },
): Check {
  const check = ok();
  if (mock && (q.lesson == null || q.lesson < 1 || q.lesson > mock.lessonCount)) {
    check.errors.push("Choose the lesson this mock question comes from.");
  }
  if (!(QUESTION_TYPES as readonly string[]).includes(q.type)) check.errors.push("Choose a question type.");
  if (!(DIFFICULTIES as readonly string[]).includes(q.difficulty)) check.errors.push("Choose a difficulty.");
  if (!q.clause.trim()) check.errors.push("The clause is missing.");
  if (!q.section.trim()) check.errors.push("Choose the lesson part to re-read (section).");
  else if (sections.length && !sections.includes(q.section.trim())) {
    check.errors.push(`Section “${q.section}” is not in this file's sections: list.`);
  }
  if (!q.prompt.trim()) check.errors.push("Write the question.");
  if (!q.explanation.trim()) check.errors.push("Write the explanation.");
  if (q.type === "true_false") {
    if (typeof q.answer !== "boolean") check.errors.push("Choose True or False.");
  } else {
    if (q.options.length !== 4) check.errors.push(`Needs exactly 4 options (has ${q.options.length}).`);
    q.options.forEach((o, i) => {
      if (!o.text.trim()) check.errors.push(`Option ${i + 1}: write the text.`);
      if (!o.why.trim()) check.errors.push(`Option ${i + 1}: write why it is right or wrong.`);
    });
    const correct = q.options.filter((o) => o.correct).length;
    if (correct !== 1) check.errors.push(`Exactly one option must be correct (has ${correct}).`);
    if (q.shuffle_options && needsFixedOrder(q.options)) check.errors.push(FIXED_ORDER_MESSAGE);
  }
  return check;
}

/** The whole file after the change: still valid YAML / front matter. */
export function validateWholeFile(path: string, text: string): string[] {
  if (path.endsWith(".yaml") || path.endsWith(".yml")) {
    const doc = parseDocument(text);
    return doc.errors.length ? [`The file would not be valid YAML: ${doc.errors[0].message.split("\n")[0]}`] : [];
  }
  const fm = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
  if (!fm) return ["The file would lose its front matter (--- lines)."];
  const doc = parseDocument(fm[1]);
  return doc.errors.length ? [`The front matter would not be valid YAML: ${doc.errors[0].message.split("\n")[0]}`] : [];
}
