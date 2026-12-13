import "server-only";

import { readFileSync } from "node:fs";
import path from "node:path";
import { cache } from "react";

/*
 * The production dependency list made by scripts/generate-licences.mjs
 * (before `next dev` and `next build`). Read at build time only: the
 * licence pages are prerendered.
 */

export type Licensed = {
  name: string;
  version: string;
  licence: string;
  link: string;
  /** The package's own licence file, or null when it ships none. */
  text: string | null;
  /** URL segment for the package page. */
  slug: string;
};

export type LicenceGroup = { licence: string; packages: Licensed[] };

const FILE = path.join(process.cwd(), "lib", "licences", "generated.json");

/** "@scope/name" 1.2.3 → "scope--name-1.2.3" (safe in a URL segment). */
export function licenceSlug(name: string, version: string): string {
  return `${name}-${version}`.replace(/^@/, "").replace(/\//g, "--");
}

export const getLicensedPackages = cache((): Licensed[] => {
  try {
    const data = JSON.parse(readFileSync(FILE, "utf8")) as { packages: Omit<Licensed, "slug">[] };
    return data.packages.map((p) => ({ ...p, slug: licenceSlug(p.name, p.version) }));
  } catch {
    // Not generated (e.g. `next build` run without the prebuild step).
    return [];
  }
});

/** Grouped by licence, the largest group first. */
export function getLicenceGroups(): LicenceGroup[] {
  const groups = new Map<string, Licensed[]>();
  for (const p of getLicensedPackages()) {
    groups.set(p.licence, [...(groups.get(p.licence) ?? []), p]);
  }
  return [...groups.entries()]
    .map(([licence, packages]) => ({ licence, packages }))
    .sort((a, b) => b.packages.length - a.packages.length || a.licence.localeCompare(b.licence));
}

export function getLicensedPackage(slug: string): Licensed | undefined {
  return getLicensedPackages().find((p) => p.slug === slug);
}
