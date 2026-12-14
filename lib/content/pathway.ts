import "server-only";

import fs from "node:fs";
import path from "node:path";

import { parse as parseYaml } from "yaml";
import { cache } from "react";

import type { Standard } from "./types";

/*
 * The learning pathway (content/pathway.yaml): themed modules, foundations
 * first. Standards are written in number order and each published one drops
 * into its module. Used for the order standards open in, the Learn page and
 * the CPSS study plan.
 */

export type PathwayModule = { id: string; title: string; description: string; standards: number[] };

const TOTAL_STANDARDS = 61;

export const getPathway = cache((): PathwayModule[] => {
  const file = path.join(process.cwd(), "content", "pathway.yaml");
  const raw = parseYaml(fs.readFileSync(file, "utf8")) as { modules?: PathwayModule[] };
  const modules = (raw.modules ?? []).map((m) => ({
    id: String(m.id),
    title: String(m.title),
    description: String(m.description ?? ""),
    standards: (m.standards ?? []).map(Number),
  }));
  const seen = modules.flatMap((m) => m.standards);
  const missing = Array.from({ length: TOTAL_STANDARDS }, (_, i) => i + 1).filter((n) => !seen.includes(n));
  const repeated = seen.filter((n, i) => seen.indexOf(n) !== i);
  if (missing.length || repeated.length) {
    throw new Error(
      `content/pathway.yaml: every standard 1–${TOTAL_STANDARDS} must appear once (missing: ${missing.join(", ") || "none"}; repeated: ${repeated.join(", ") || "none"})`,
    );
  }
  return modules;
});

/** Position of a standard number in the pathway (module index, then place). */
export function pathwayRank(number: number): number {
  const modules = getPathway();
  for (let m = 0; m < modules.length; m += 1) {
    const i = modules[m].standards.indexOf(number);
    if (i >= 0) return m * 100 + i;
  }
  return 10_000 + number;
}

export function moduleOf(number: number): PathwayModule | undefined {
  return getPathway().find((m) => m.standards.includes(number));
}

/** Standards in pathway order. */
export function inPathwayOrder<T extends Pick<Standard, "number">>(standards: T[]): T[] {
  return [...standards].sort((a, b) => pathwayRank(a.number) - pathwayRank(b.number));
}
