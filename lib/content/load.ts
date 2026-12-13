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
 */

const CONTENT_DIR = path.join(process.cwd(), "content");

/**
 * Whether students may see content with this status. Everything is shown
 * while the app is in development (see content/README.md). Switch this to
 * `status === "published"` before launch.
 */
export function isVisibleToStudents(status: ContentStatus): boolean {
  void status;
  return true;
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

export const getStandards = cache((): Standard[] => {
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
    .filter((s) => isVisibleToStudents(s.status))
    .sort((a, b) => a.number - b.number);
});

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

/** Lessons in the order given by standard.yaml. */
export const getLessons = cache((slug: string): Lesson[] => {
  const standard = getStandard(slug);
  if (!standard) return [];
  return standard.lessonFiles
    .map((file) => loadLesson(standard.folder, file))
    .filter((l) => isVisibleToStudents(l.status));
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

export const getKeyPoints = cache((slug: string): KeyPoints | undefined => {
  const standard = getStandard(slug);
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

export const getTerms = cache((slug: string): Term[] => {
  const standard = getStandard(slug);
  if (!standard?.termsFile) return [];
  const raw = parseYaml(read(standard.folder, standard.termsFile)) as {
    terms?: Raw[];
  };
  const list = raw.terms ?? [];
  const names = new Map(list.map((t) => [str(t.id), str(t.term)]));

  return list.map((t) => {
    const appearsIn = Array.isArray(t.appears_in) ? (t.appears_in as Raw[]) : [];
    const clauses = appearsIn
      .filter((a) => str(a.standard) === standard.id)
      .flatMap((a) => str(a.clause).split(","))
      .map((c) => c.trim())
      .filter(Boolean);
    const opposite = t.opposite ? names.get(str(t.opposite)) : undefined;
    return {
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
    } satisfies Term;
  });
});
