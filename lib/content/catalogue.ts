import "server-only";

import { readFileSync } from "node:fs";
import path from "node:path";
import { cache } from "react";
import { parse as parseYaml } from "yaml";

import { getLessons, getStandards } from "./load";

/*
 * The catalogue of every AAOIFI Shari'ah Standard (content/catalogue.yaml,
 * titles only). An entry is available when content/ has a published
 * folder for it; the rest are "Coming soon".
 */

export type CatalogueEntry = {
  number: number;
  /** "SS 8". */
  label: string;
  title: string;
  arabicTitle: string | null;
  note: string | null;
  /** Set when students can open it. */
  slug: string | null;
  lessonCount: number;
};

type Raw = Record<string, unknown>;

export const getCatalogue = cache((): CatalogueEntry[] => {
  const raw = parseYaml(readFileSync(path.join(process.cwd(), "content", "catalogue.yaml"), "utf8")) as Raw;
  const list = Array.isArray(raw.standards) ? (raw.standards as Raw[]) : [];
  const published = new Map(getStandards().map((s) => [s.number, s]));
  return list
    .map((r) => {
      const number = Number(r.number);
      const standard = published.get(number);
      return {
        number,
        label: `SS ${number}`,
        title: standard?.title ?? String(r.title ?? ""),
        arabicTitle: standard?.arabicTitle ?? (r.arabic_title ? String(r.arabic_title) : null),
        note: r.note ? String(r.note) : null,
        slug: standard?.slug ?? null,
        lessonCount: standard ? getLessons(standard.slug).length : 0,
      };
    })
    .sort((a, b) => a.number - b.number);
});
