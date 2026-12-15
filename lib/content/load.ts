import "server-only";

import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { cache } from "react";
import { parse as parseYaml } from "yaml";

import { splitCardMeta } from "./cards";
import { extractToc, readingMinutes } from "./markdown";
import type {
  ContentStatus,
  KeyPoints,
  Lesson,
  LessonMeta,
  Standard,
  Term,
  TermCategory,
} from "./types";

/*
 * Reads the study content from content/ at build time. Pages that use these
 * functions are prerendered, so nothing here runs per request.
 *
 * The questions/ folders are deliberately never read here: question answers
 * must not reach the browser before a student has answered.
 *
 * Publishing: the plain loaders (getStandards, getLessons, getKeyPoints,
 * getTerms, ...) return only what students may see, so student pages never
 * prerender unpublished content. Staff pages use the getAll* / getAny*
 * loaders, which return everything with its status.
 *
 * Lessons are published in order: students see lessons 1..n while each of
 * them is published, and nothing after the first unpublished one. Lesson
 * numbers, question files and saved progress are all keyed by position,
 * so this keeps every number stable (lesson 3 is always lesson 3).
 */

const CONTENT_DIR = path.join(process.cwd(), "content");

/** Whether students may see content with this status: only Published. */
export function isVisibleToStudents(status: ContentStatus): boolean {
  return status === "published";
}

type Raw = Record<string, unknown>;

const str = (v: unknown, fallback = ""): string =>
  typeof v === "string" ? v : v == null ? fallback : String(v);
const strList = (v: unknown): string[] =>
  Array.isArray(v) ? v.map((x) => str(x)) : [];
const status = (v: unknown): ContentStatus => {
  const s = str(v, "draft");
  return (["draft", "in_review", "approved", "published"] as const).includes(
    s as ContentStatus,
  )
    ? (s as ContentStatus)
    : "draft";
};

/** Splits `---` YAML front matter from a Markdown file. */
function splitFrontMatter(source: string): { data: Raw; body: string } {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(source);
  if (!match) return { data: {}, body: source };
  return {
    data: (parseYaml(match[1]) ?? {}) as Raw,
    body: source.slice(match[0].length),
  };
}

function read(...parts: string[]): string {
  return readFileSync(path.join(CONTENT_DIR, ...parts), "utf8");
}

/** Every standard, whatever its status (staff pages). */
export const getAllStandards = cache((): Standard[] => {
  return readdirSync(CONTENT_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && /^[a-z]+\d+/.test(d.name))
    .map((d) => {
      const raw = parseYaml(read(d.name, "standard.yaml")) as Raw;
      const series = str(raw.series, "SS");
      const number = Number(raw.number);
      return {
        slug: d.name.split("-")[0],
        folder: d.name,
        id: str(raw.id),
        series,
        number,
        label: `${series} ${number}`,
        title: str(raw.title),
        arabicTitle: raw.arabic_title ? str(raw.arabic_title) : undefined,
        theme: raw.theme != null ? Number(raw.theme) : undefined,
        themeTitle: raw.theme_title ? str(raw.theme_title) : undefined,
        status: status(raw.status),
        lessonFiles: strList(raw.lessons),
        keyPointsFile: raw.key_points ? str(raw.key_points) : undefined,
        termsFile: raw.terms ? str(raw.terms) : undefined,
      } satisfies Standard;
    })
    .sort((a, b) => a.number - b.number);
});

/** A standard by slug, whatever its status (staff pages). */
export const getAnyStandard = cache((slug: string): Standard | undefined =>
  getAllStandards().find((s) => s.slug === slug),
);

/** The standards students may see. */
export const getStandards = cache((): Standard[] =>
  getAllStandards().filter((s) => isVisibleToStudents(s.status)),
);

export const getStandard = cache((slug: string): Standard | undefined =>
  getStandards().find((s) => s.slug === slug),
);

const loadLesson = cache((folder: string, file: string): Lesson => {
  const { data, body } = splitFrontMatter(read(folder, file));
  const minutes = readingMinutes(body);
  const estimated = Number(data.estimated_minutes);
  return {
    id: str(data.id),
    order: Number(data.order),
    title: str(data.title),
    covers: strList(data.covers),
    status: status(data.status),
    goals: strList(data.goals),
    readingMinutes: minutes,
    estimatedMinutes: estimated > 0 ? Math.round(estimated) : minutes,
    body,
    toc: extractToc(body),
    cards: splitCardMeta(body),
  };
});

/** Every lesson of any standard, in the order given by standard.yaml (staff pages). */
export const getAllLessons = cache((slug: string): Lesson[] => {
  const standard = getAnyStandard(slug);
  if (!standard) return [];
  return standard.lessonFiles.map((file) => loadLesson(standard.folder, file));
});

/**
 * The lessons students may see, in order: the published lessons up to the
 * first one that isn't (see the note at the top).
 */
export const getLessons = cache((slug: string): Lesson[] => {
  if (!getStandard(slug)) return [];
  const all = getAllLessons(slug);
  const firstHidden = all.findIndex((l) => !isVisibleToStudents(l.status));
  return firstHidden === -1 ? all : all.slice(0, firstHidden);
});

export function getLessonMetas(slug: string): LessonMeta[] {
  return getLessons(slug).map((lesson) => {
    const meta: LessonMeta & Partial<Lesson> = { ...lesson };
    delete meta.body;
    delete meta.toc;
    delete meta.cards;
    return meta;
  });
}

/** A lesson by its position (1-based), with its neighbours. */
export function getLesson(slug: string, position: number) {
  const lessons = getLessons(slug);
  const lesson = lessons[position - 1];
  if (!lesson) return undefined;
  return {
    lesson,
    position,
    total: lessons.length,
    previous: lessons[position - 2],
    next: lessons[position],
  };
}

/** The key points students may see (published, in a published standard). */
export const getKeyPoints = cache((slug: string): KeyPoints | undefined => {
  if (!getStandard(slug)) return undefined;
  const keyPoints = getAnyKeyPoints(slug);
  return keyPoints && isVisibleToStudents(keyPoints.status) ? keyPoints : undefined;
});

/** A standard's key points whatever their status (staff pages). */
export const getAnyKeyPoints = cache((slug: string): KeyPoints | undefined => {
  const standard = getAnyStandard(slug);
  if (!standard?.keyPointsFile) return undefined;
  const { data, body } = splitFrontMatter(
    read(standard.folder, standard.keyPointsFile),
  );
  const sections: KeyPoints["sections"] = [];
  for (const line of body.split(/\r?\n/)) {
    const heading = /^##\s+(.+)$/.exec(line);
    const bullet = /^[-*]\s+(.+)$/.exec(line);
    if (heading) sections.push({ title: heading[1].trim(), points: [] });
    else if (bullet && sections.length > 0) {
      sections[sections.length - 1].points.push(bullet[1].trim());
    }
  }
  return { title: str(data.title), status: status(data.status), sections };
});

/**
 * The terms students may see (terms.yaml published, in a published standard):
 * the standard's own terms, then shared terms from other standards' published
 * terms files whose `appears_in` names this standard (each term card lives in
 * one file only, so it is never duplicated). A shared term carries `home`, the
 * slug of the standard whose file holds it.
 */
export const getTerms = cache((slug: string): Term[] => {
  const standard = getStandard(slug);
  if (!standard || !isVisibleToStudents(getTermsStatus(slug))) return [];
  const own = getAllTerms(slug);
  const seen = new Set(own.map((t) => t.id));
  const shared: Term[] = [];
  for (const other of getStandards()) {
    if (other.slug === slug || !isVisibleToStudents(getTermsStatus(other.slug))) continue;
    for (const term of termsFrom(other.slug, standard.id)) {
      if (seen.has(term.id)) continue;
      seen.add(term.id);
      shared.push({ ...term, home: other.slug });
    }
  }
  shared.sort((a, b) => a.term.localeCompare(b.term));
  // A shared term links only to related terms this standard also shows.
  for (const term of shared) term.related = term.related.filter((r) => seen.has(r.id));
  return [...own, ...shared];
});

const readTermsFile = cache((slug: string): { status: ContentStatus; terms: Raw[] } | undefined => {
  const standard = getAnyStandard(slug);
  if (!standard?.termsFile) return undefined;
  const raw = (parseYaml(read(standard.folder, standard.termsFile)) ?? {}) as {
    status?: unknown;
    terms?: Raw[];
  };
  return { status: status(raw.status), terms: raw.terms ?? [] };
});

/** The status of a standard's terms.yaml (its top-level `status:`). */
export function getTermsStatus(slug: string): ContentStatus {
  return readTermsFile(slug)?.status ?? "draft";
}

/** A standard's own terms (its terms.yaml) whatever their status (staff pages). */
export const getAllTerms = cache((slug: string): Term[] => {
  const standard = getAnyStandard(slug);
  if (!standard) return [];
  return termsFrom(slug, standard.id, true);
});

/**
 * Terms from `slug`'s terms.yaml, with the clauses where each appears in the
 * standard `forId` (e.g. "SS02"). Unless `all`, only terms whose `appears_in`
 * names `forId`.
 */
function termsFrom(slug: string, forId: string, all = false): Term[] {
  const file = readTermsFile(slug);
  if (!file) return [];
  const list = file.terms;
  const names = new Map(list.map((t) => [str(t.id), str(t.term)]));

  return list.flatMap((t) => {
    const appearsIn = Array.isArray(t.appears_in) ? (t.appears_in as Raw[]) : [];
    const here = appearsIn.filter((a) => str(a.standard) === forId);
    if (!all && here.length === 0) return [];
    const clauses = here
      .flatMap((a) => str(a.clause).split(","))
      .map((c) => c.trim())
      .filter(Boolean);
    const opposite = t.opposite ? names.get(str(t.opposite)) : undefined;
    return [
      {
        id: str(t.id),
        term: str(t.term),
        search: strList(t.search),
        arabic: t.arabic ? str(t.arabic) : undefined,
        category: (str(t.category) === "finance"
          ? "finance"
          : "arabic") as TermCategory,
        meaning: str(t.meaning),
        example: t.example ? str(t.example) : undefined,
        nonExample: t.non_example ? str(t.non_example) : undefined,
        opposite,
        clauses,
        related: strList(t.related)
          .filter((id) => names.has(id))
          .map((id) => ({ id, term: names.get(id)! })),
      } satisfies Term,
    ];
  });
}

/** The pseudo-standard slug that expressions are filed under (word bank, flashcards). */
export const WORDS_SLUG = "words";

/**
 * Real-world and exam-style expressions (content/expressions.yaml), as Term
 * cards so the word bank and flashcards can show them like terms.
 */
export const getExpressions = cache((): Term[] => {
  let raw: Raw;
  try {
    raw = (parseYaml(read("expressions.yaml")) ?? {}) as Raw;
  } catch {
    return [];
  }
  const list = Array.isArray(raw.expressions) ? (raw.expressions as Raw[]) : [];
  const seen = new Set<string>();
  return list.flatMap((e) => {
    const id = str(e.id);
    if (!id || seen.has(id)) return [];
    seen.add(id);
    return [
      {
        id,
        term: str(e.phrase),
        search: strList(e.search),
        category: "finance" as TermCategory,
        meaning: str(e.meaning),
        example: e.example ? str(e.example) : undefined,
        clauses: [],
        related: [],
        home: WORDS_SLUG,
      } satisfies Term,
    ];
  });
});
