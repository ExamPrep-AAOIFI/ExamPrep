import { Document, isMap, isSeq, parseDocument } from "yaml";

import { splitCardMeta, type CardType } from "@/lib/content/cards";

/*
 * Reading and changing content files for the editor, one part at a time,
 * leaving the rest of the file exactly as it was. Pure functions with no
 * file access, so the browser (live preview, validation) and the server
 * (building the commit) share them. See content/README.md for the formats.
 */

// --- Lessons -----------------------------------------------------------------

const FRONT_MATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;
const MARKER_LINE = /^<!--\s*card:\s*([a-z]+)\s*-->[ \t]*$/gm;

export type LessonCardPart = {
  index: number;
  key: string;
  type: CardType;
  title: string;
  /** The card's Markdown, starting with its marker line. */
  text: string;
};

export type LessonParts = {
  /** The YAML between the `---` lines. */
  frontMatter: string;
  /** Everything up to and including the closing `---` line. */
  head: string;
  cards: LessonCardPart[];
};

export function splitLesson(source: string): LessonParts {
  const fm = FRONT_MATTER.exec(source);
  const head = fm ? fm[0] : "";
  const body = source.slice(head.length);
  const metas = splitCardMeta(body);
  const markers = [...body.matchAll(MARKER_LINE)];
  const starts = markers.length ? markers.map((m, i) => (i === 0 ? 0 : (m.index ?? 0))) : [0];
  const cards = metas.map((meta, i) => ({
    index: i,
    key: meta.key,
    type: meta.type,
    title: meta.title,
    text: body.slice(starts[i], starts[i + 1] ?? body.length),
  }));
  return { frontMatter: fm ? fm[1] : "", head, cards };
}

/** The lesson file with one card replaced (found by its key). */
export function replaceLessonCard(source: string, key: string, text: string): string | null {
  const parts = splitLesson(source);
  const card = parts.cards.find((c) => c.key === key);
  if (!card) return null;
  // Untouched cards stay byte for byte; the edited one ends with one blank line.
  const before = parts.cards.slice(0, card.index).map((c) => c.text).join("");
  const after = parts.cards.slice(card.index + 1).map((c) => c.text).join("");
  const isLast = card.index === parts.cards.length - 1;
  const edited = isLast ? `${text.trimEnd()}\n` : `${text.trimEnd()}\n\n`;
  return `${parts.head}${before}${edited}${after}`;
}

/** The lesson file with new front matter (YAML without the `---` lines). */
export function replaceFrontMatter(source: string, yaml: string): string {
  const fm = FRONT_MATTER.exec(source);
  const body = fm ? source.slice(fm[0].length) : source;
  const sep = fm && fm[0].endsWith("\n\n") ? "\n" : "";
  return `---\n${yaml.trim()}\n---\n${sep}${body}`;
}

// --- Key points --------------------------------------------------------------

export type KeyPointPart = { index: number; title: string; text: string };

export function splitKeyPoints(source: string): { head: string; sections: KeyPointPart[] } {
  const fm = FRONT_MATTER.exec(source);
  const headEnd = fm ? fm[0].length : 0;
  const body = source.slice(headEnd);
  const starts = [...body.matchAll(/^##\s+.+$/gm)].map((m) => m.index ?? 0);
  const intro = starts.length ? body.slice(0, starts[0]) : body;
  const sections = starts.map((start, i) => {
    const text = body.slice(start, starts[i + 1] ?? body.length);
    return { index: i, title: /^##\s+(.+?)\s*$/m.exec(text)?.[1] ?? "", text };
  });
  return { head: source.slice(0, headEnd) + intro, sections };
}

export function replaceKeyPointSection(source: string, index: number, text: string): string | null {
  const { head, sections } = splitKeyPoints(source);
  if (!sections[index]) return null;
  const isLast = index === sections.length - 1;
  return (
    head +
    sections
      .map((s) => (s.index === index ? (isLast ? `${text.trimEnd()}\n` : `${text.trimEnd()}\n\n`) : s.text))
      .join("")
  );
}

// --- Terms -------------------------------------------------------------------

/** The parts of a term card the editor changes. Other keys stay as they are. */
export type TermFields = {
  term: string;
  arabic: string;
  category: "arabic" | "finance";
  meaning: string;
  example: string;
  non_example: string;
  /** Comma-separated plain spellings for search. */
  search: string;
};

function yamlDoc(source: string): Document.Parsed {
  return parseDocument(source, { keepSourceTokens: false });
}

/** Same style as our files: `[a, b]`, long lines kept whole. */
const TO_STRING = { lineWidth: 0, flowCollectionPadding: false } as const;

/**
 * Writes back only list item `i` of `listKey`: the item is re-serialised on
 * its own and spliced into the original text, so the rest of the file
 * (comments, quotes, indentation) is untouched.
 */
function spliceItem(source: string, doc: Document.Parsed, listKey: string, i: number): string {
  const list = doc.get(listKey);
  if (!isSeq(list)) return doc.toString(TO_STRING);
  const item = list.items[i];
  const original = parseDocument(source).get(listKey);
  const range = isSeq(original) && isMap(original.items[i]) ? original.items[i].range : null;
  if (!isMap(item) || !range) return doc.toString(TO_STRING);
  const [start, valueEnd] = range;
  const column = start - (source.lastIndexOf("\n", start - 1) + 1);
  // Follow the item's own style for lists inside it (the files use both).
  const nested = /\n([ \t]*)[\w-]+:[ \t]*\r?\n([ \t]*)- /.exec(source.slice(start, valueEnd));
  const indentSeq = nested ? nested[2].length > nested[1].length : false;
  const text = new Document(item)
    .toString({ ...TO_STRING, indentSeq })
    .trimEnd()
    .split("\n")
    .map((line, n) => (n === 0 || line === "" ? line : " ".repeat(column) + line))
    .join("\n");
  // Keep the blank line (or end of file) that followed the item.
  const trailing = /\s*$/.exec(source.slice(start, valueEnd))?.[0] ?? "";
  return source.slice(0, start) + text + trailing + source.slice(valueEnd);
}

/** Sets a key only when its value really changes, so untouched keys keep their style. */
function setIfChanged(doc: Document.Parsed, path: (string | number)[], value: unknown) {
  const current = doc.getIn(path);
  const plain = current && typeof current === "object" && "toJSON" in current
    ? (current as { toJSON: () => unknown }).toJSON()
    : current;
  if (JSON.stringify(plain) === JSON.stringify(value)) return;
  // Empty and null mean the same here ("arabic: null" stays as it is).
  if ((plain == null || plain === "") && (value == null || value === "")) return;
  if (value === "" || value == null) {
    doc.deleteIn(path);
    return;
  }
  doc.setIn(path, typeof value === "object" ? doc.createNode(value, { flow: Array.isArray(value) && value.every((v) => typeof v !== "object") }) : value);
}

function findIndex(doc: Document.Parsed, listKey: string, id: string): number {
  const list = doc.get(listKey);
  if (!isSeq(list)) return -1;
  return list.items.findIndex((item) => isMap(item) && String(item.get("id")) === id);
}

export function readTerm(source: string, id: string): (TermFields & { id: string }) | null {
  const doc = yamlDoc(source);
  const i = findIndex(doc, "terms", id);
  if (i < 0) return null;
  const t = (doc.toJS() as { terms: Record<string, unknown>[] }).terms[i];
  const s = (v: unknown) => (v == null ? "" : String(v));
  return {
    id,
    term: s(t.term),
    arabic: s(t.arabic),
    category: t.category === "finance" ? "finance" : "arabic",
    meaning: s(t.meaning),
    example: s(t.example),
    non_example: s(t.non_example),
    search: Array.isArray(t.search) ? t.search.map(String).join(", ") : "",
  };
}

export function replaceTerm(source: string, id: string, fields: TermFields): string | null {
  const doc = yamlDoc(source);
  const i = findIndex(doc, "terms", id);
  if (i < 0) return null;
  const set = (key: string, value: unknown) => setIfChanged(doc, ["terms", i, key], value);
  set("term", fields.term.trim());
  set("arabic", fields.arabic.trim());
  set("category", fields.category);
  set("meaning", fields.meaning.trim());
  set("example", fields.example.trim());
  set("non_example", fields.non_example.trim());
  set(
    "search",
    fields.search
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean),
  );
  return spliceItem(source, doc, "terms", i);
}

// --- Quiz questions ----------------------------------------------------------

export const QUESTION_TYPES = ["true_false", "mcq", "which_clause", "scenario"] as const;
export const DIFFICULTIES = ["easy", "medium", "hard"] as const;

export type QuestionFields = {
  id: string;
  type: (typeof QUESTION_TYPES)[number];
  difficulty: (typeof DIFFICULTIES)[number];
  clause: string;
  section: string;
  prompt: string;
  explanation: string;
  /** true_false only. */
  answer: boolean;
  /** Other types: 4 options. */
  options: { text: string; correct: boolean; why: string }[];
  /** False: options keep their written order (A–D). Saved only when false. */
  shuffle_options: boolean;
  /** Mock questions only: the lesson to re-read. Null for lesson pools. */
  lesson: number | null;
};

export function readQuestion(source: string, id: string): QuestionFields | null {
  const doc = yamlDoc(source);
  const i = findIndex(doc, "questions", id);
  if (i < 0) return null;
  const q = (doc.toJS() as { questions: Record<string, unknown>[] }).questions[i];
  const s = (v: unknown) => (v == null ? "" : String(v));
  const options = Array.isArray(q.options)
    ? (q.options as Record<string, unknown>[]).map((o) => ({
        text: s(o.text),
        correct: o.correct === true,
        why: s(o.why),
      }))
    : [];
  return {
    id,
    type: (QUESTION_TYPES as readonly string[]).includes(s(q.type)) ? (q.type as QuestionFields["type"]) : "mcq",
    difficulty: (DIFFICULTIES as readonly string[]).includes(s(q.difficulty))
      ? (q.difficulty as QuestionFields["difficulty"])
      : "medium",
    clause: s(q.clause),
    section: s(q.section),
    prompt: s(q.prompt),
    explanation: s(q.explanation),
    answer: q.answer === true,
    options,
    shuffle_options: q.shuffle_options !== false,
    lesson: Number.isInteger(Number(q.lesson)) && Number(q.lesson) > 0 ? Number(q.lesson) : null,
  };
}

/** The question pool's `sections:` keys (where a wrong answer sends the student). */
export function questionSections(source: string): string[] {
  const raw = (yamlDoc(source).toJS() ?? {}) as { sections?: Record<string, unknown> };
  return Object.keys(raw.sections ?? {});
}

export function replaceQuestion(source: string, id: string, q: QuestionFields): string | null {
  const doc = yamlDoc(source);
  const i = findIndex(doc, "questions", id);
  if (i < 0) return null;
  const path = (key: string) => ["questions", i, key];
  const set = (key: string, value: unknown) => setIfChanged(doc, path(key), value);
  set("type", q.type);
  set("difficulty", q.difficulty);
  if (q.lesson != null) set("lesson", q.lesson);
  set("clause", q.clause.trim());
  set("section", q.section.trim());
  set("prompt", q.prompt.trim());
  if (q.type === "true_false") {
    doc.deleteIn(path("options"));
    if (doc.getIn(path("answer")) !== q.answer) {
      // New key: before the explanation, as in the files.
      const explanation = doc.getIn(path("explanation"));
      doc.deleteIn(path("explanation"));
      doc.setIn(path("answer"), q.answer);
      if (explanation != null) doc.setIn(path("explanation"), explanation);
    }
  } else {
    doc.deleteIn(path("answer"));
    const options = q.options.map((o) => ({ text: o.text.trim(), correct: o.correct, why: o.why.trim() }));
    if (doc.getIn(path("options")) == null) {
      const explanation = doc.getIn(path("explanation"));
      doc.deleteIn(path("explanation"));
      set("options", options);
      if (explanation != null) doc.setIn(path("explanation"), explanation);
    } else {
      set("options", options);
    }
  }
  set("explanation", q.explanation.trim());
  // Written only when the order must stay; the default (shuffle) is no key.
  if (q.type !== "true_false" && !q.shuffle_options) set("shuffle_options", false);
  else if (doc.getIn(path("shuffle_options")) != null) doc.deleteIn(path("shuffle_options"));
  return spliceItem(source, doc, "questions", i);
}

// --- Status (publishing) -----------------------------------------------------

export const PUBLISH_STATUSES = ["draft", "in_review", "published"] as const;
export type PublishStatus = (typeof PUBLISH_STATUSES)[number];

const STATUS_LINE = /^status:[ \t]*[^\s#]*/m;

/**
 * Sets `status:` in a Markdown file's front matter or at the top level of a
 * YAML file, changing only that line (a comment after it stays). Adds the
 * line when the file has none (terms.yaml).
 */
export function setStatus(source: string, path: string, status: PublishStatus): string | null {
  if (!(PUBLISH_STATUSES as readonly string[]).includes(status)) return null;
  if (path.endsWith(".md")) {
    const fm = FRONT_MATTER.exec(source);
    if (!fm) return null;
    const yaml = STATUS_LINE.test(fm[1]) ? fm[1].replace(STATUS_LINE, `status: ${status}`) : `${fm[1]}\nstatus: ${status}`;
    return source.slice(0, fm.index) + fm[0].replace(fm[1], yaml) + source.slice(fm.index + fm[0].length);
  }
  if (STATUS_LINE.test(source)) return source.replace(STATUS_LINE, `status: ${status}`);
  // No status yet: add it as the first key, after any leading comments.
  return source.replace(/^((?:#.*\r?\n)*)/, `$1status: ${status}\n`);
}

/** The current `status:` of a file (as setStatus reads it), or "draft". */
export function readStatus(source: string, path: string): string {
  const text = path.endsWith(".md") ? (FRONT_MATTER.exec(source)?.[1] ?? "") : source;
  return /^status:[ \t]*([^\s#]+)/m.exec(text)?.[1].replace(/^["']|["']$/g, "") ?? "draft";
}
