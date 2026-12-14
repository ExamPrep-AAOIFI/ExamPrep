import "server-only";

import { readFileSync } from "node:fs";
import path from "node:path";
import { cache } from "react";
import { parse as parseYaml } from "yaml";

import { getAllLessons, getAllStandards, getLessons, isVisibleToStudents } from "./load";

/*
 * A standard's Contents (`contents:` in standard.yaml), in the order of the
 * AAOIFI standard: Preface; Statement of the Standard (numbered sections);
 * Adoption of the Standard; Appendix (a) brief history; Appendix (b)
 * Shari'ah basis. Labels are our own words; each entry names the lesson
 * and card that teaches it.
 *
 * Coverage check: checkContents() throws, failing the build, when an entry
 * of a published standard points to a lesson or card that doesn't exist.
 */

export type ContentsEntry = {
  label: string;
  /** "2/1/1", "Preface", "Appendix B". */
  clause: string;
  /** 1-based lesson position. */
  lesson: number;
  /** The card's key (its first heading id). */
  card: string;
};

export type ContentsGroup = {
  id: string;
  title: string;
  /** Statement sections, numbered; other parts have one unnamed section. */
  sections: { number?: number; title?: string; items: ContentsEntry[] }[];
};

const PARTS = [
  { key: "preface", title: "Preface" },
  { key: "statement", title: "Statement of the Standard" },
  { key: "adoption", title: "Adoption of the Standard" },
  { key: "appendix_a", title: "Appendix (a): Brief history of the standard" },
  { key: "appendix_b", title: "Appendix (b): The Shari'ah basis" },
  { key: "appendix_c", title: "Appendix (c): Definitions" },
] as const;

type Raw = Record<string, unknown>;

function toEntry(raw: unknown): ContentsEntry {
  const r = (raw ?? {}) as Raw;
  return {
    label: String(r.label ?? ""),
    clause: String(r.clause ?? ""),
    lesson: Number(r.lesson),
    card: String(r.card ?? ""),
  };
}

const readContents = cache((folder: string): ContentsGroup[] => {
  const raw = parseYaml(readFileSync(path.join(process.cwd(), "content", folder, "standard.yaml"), "utf8")) as Raw;
  const contents = (raw.contents ?? null) as Raw | null;
  if (!contents) return [];
  const groups: ContentsGroup[] = [];
  for (const part of PARTS) {
    const value = contents[part.key];
    if (!Array.isArray(value) || value.length === 0) continue;
    if (part.key === "statement") {
      groups.push({
        id: part.key,
        title: part.title,
        sections: value.map((s: Raw) => ({
          number: Number(s.section),
          title: String(s.title ?? ""),
          items: Array.isArray(s.items) ? s.items.map(toEntry) : [],
        })),
      });
    } else {
      groups.push({ id: part.key, title: part.title, sections: [{ items: value.map(toEntry) }] });
    }
  }
  return groups;
});

/** Problems with one standard's contents ("lesson 7 doesn't exist", ...). */
export function contentsProblems(slug: string): string[] {
  const standard = getAllStandards().find((s) => s.slug === slug);
  if (!standard) return [];
  const lessons = getAllLessons(slug);
  const problems: string[] = [];
  for (const group of readContents(standard.folder)) {
    for (const section of group.sections) {
      for (const e of section.items) {
        const where = `${standard.label} contents, "${e.label || "(no label)"}"`;
        if (!e.label || !e.clause) problems.push(`${where}: needs a label and a clause`);
        const lesson = Number.isInteger(e.lesson) ? lessons[e.lesson - 1] : undefined;
        if (!lesson) {
          problems.push(`${where}: lesson ${e.lesson} doesn't exist`);
          continue;
        }
        if (!lesson.cards.some((c) => c.key === e.card)) {
          problems.push(`${where}: lesson ${e.lesson} has no card "${e.card}"`);
        }
      }
    }
  }
  return problems;
}

/** Throws (failing the build) if a published standard's contents point nowhere. */
export function checkContents(): void {
  const problems = getAllStandards()
    .filter((s) => isVisibleToStudents(s.status))
    .flatMap((s) => contentsProblems(s.slug));
  if (problems.length) {
    throw new Error(`Contents coverage check failed:\n- ${problems.join("\n- ")}`);
  }
}

/**
 * A published standard's contents, checked. Entries whose lesson students
 * can't see yet are marked `available: false` (shown without a link).
 */
export const getContents = cache((slug: string) => {
  checkContents();
  const standard = getAllStandards().find((s) => s.slug === slug);
  if (!standard) return [];
  const visible = getLessons(slug).length;
  return readContents(standard.folder).map((g) => ({
    ...g,
    sections: g.sections.map((s) => ({
      ...s,
      items: s.items.map((e) => ({ ...e, available: e.lesson <= visible })),
    })),
  }));
});

export type StandardContents = ReturnType<typeof getContents>;
