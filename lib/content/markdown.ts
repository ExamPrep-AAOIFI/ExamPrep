import GithubSlugger from "github-slugger";
import type { Heading, Root } from "mdast";
import { fromMarkdown } from "mdast-util-from-markdown";
import { toString } from "mdast-util-to-string";

import type { TocItem } from "./types";

const WORDS_PER_MINUTE = 200;

/** Estimated reading time in whole minutes (at least 1). */
export function readingMinutes(markdown: string): number {
  const text = markdown
    .replace(/^>\s*\[![a-z]+\]/gm, "") // callout tags
    .replace(/[#>*_`|[\]()-]/g, " ");
  const words = text.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE));
}

/**
 * How many levels to move headings down so the top level in the file
 * becomes <h2> (the page title is the only <h1>).
 */
export function headingShift(tree: Root): number {
  let min = 6;
  for (const node of tree.children) {
    if (node.type === "heading") min = Math.min(min, node.depth);
  }
  return min === 6 ? 0 : 2 - min;
}

/** Ids for headings, in document order. Shared by the TOC and the renderer. */
export function headingIds(headings: Heading[]): string[] {
  const slugger = new GithubSlugger();
  return headings.map((h) => slugger.slug(toString(h)));
}

/** Table of contents: Parts (group labels), sections and sub-sections. */
export function extractToc(markdown: string): TocItem[] {
  const tree = fromMarkdown(markdown);
  const headings = tree.children.filter(
    (n): n is Heading => n.type === "heading",
  );
  const ids = headingIds(headings);
  const shift = headingShift(tree);
  return headings
    .map((h, i) => {
      // After the shift, h2 = top level. Map h2/h3/h4 → 1/2/3, but only
      // treat h2 as a "part" group when the file actually uses parts (# …).
      const depth = h.depth + shift;
      const hasParts = shift > 0;
      const level = hasParts ? depth - 1 : depth;
      return { id: ids[i], text: toString(h), level } as TocItem;
    })
    .filter((item) => item.level >= 1 && item.level <= 3);
}
