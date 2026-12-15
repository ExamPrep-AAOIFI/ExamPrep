import "server-only";

import { cache } from "react";

import { getCatalogue } from "./catalogue";
import { getContents } from "./contents";
import { getLessons } from "./load";

/*
 * What a clause reference in a lesson ("SS 1, clause 2/3", "(2/4/1)",
 * "SS 8") points to, for the tap box in lessons: the lesson part that
 * teaches it, or "coming soon" for a standard not written yet. Built at
 * build time; sent to the browser as plain data.
 */

export type ClauseTarget = {
  /** Our label for the part, e.g. "Hedging does not make a forward permissible". */
  label: string;
  lesson: number;
  card: string;
};

export type RefStandard = {
  number: number;
  label: string;
  title: string;
  /** Set when students can open the standard. */
  slug: string | null;
  /** Clause → the part that teaches it (published standards only). */
  clauses: Record<string, ClauseTarget>;
  /** Lesson titles and their clauses, for clauses not listed in Contents. */
  lessons: { title: string; covers: string[] }[];
};

export type ClauseRefData = { current: number; standards: RefStandard[] };

export const getClauseRefData = cache((): RefStandard[] =>
  getCatalogue().map((c) => {
    const clauses: Record<string, ClauseTarget> = {};
    const lessons = c.slug ? getLessons(c.slug).map((l) => ({ title: l.title, covers: l.covers })) : [];
    if (c.slug) {
      for (const group of getContents(c.slug)) {
        for (const section of group.sections) {
          for (const e of section.items) {
            if (!e.available || !/^\d+(\/\d+)+$/.test(e.clause) || clauses[e.clause]) continue;
            clauses[e.clause] = { label: e.label, lesson: e.lesson, card: e.card };
          }
        }
      }
    }
    return { number: c.number, label: c.label, title: c.title, slug: c.slug, clauses, lessons };
  }),
);
