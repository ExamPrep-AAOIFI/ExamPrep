import type { Heading } from "mdast";
import { fromMarkdown } from "mdast-util-from-markdown";
import { parse as parseYaml } from "yaml";

import { headingIds } from "./markdown";

/*
 * Lesson cards. See content/README.md, "Card format". Each card starts with
 * `<!-- card: type -->` on its own line. Used by the remark plugin (to group
 * the rendered Markdown) and by the loader (for card titles and counts), so
 * both agree on where cards start.
 */

export const CARD_TYPES = [
  "overview",
  "case",
  "content",
  "checkpoint",
  "summary",
] as const;
export type CardType = (typeof CARD_TYPES)[number];

export type CardMeta = {
  type: CardType;
  title: string;
  /**
   * Stable name for the card, for bookmarks, notes and links: the id of its
   * first heading, or "card-N" (1-based) when it has none. `#key` in a
   * lesson URL opens the card.
   */
  key: string;
};

/** A practice question inside a lesson. Ungraded, so it may reach the browser. */
export type CheckpointData = {
  question: string;
  options: { text: string; correct: boolean }[];
  explanation: string;
};

/** Matches a whole card marker, e.g. `<!-- card: content -->`. */
export const CARD_MARKER = /^<!--\s*card:\s*([a-z]+)\s*-->$/;
const CARD_MARKER_LINE = /^<!--\s*card:\s*([a-z]+)\s*-->[ \t]*$/gm;

export function toCardType(value: string): CardType {
  return (CARD_TYPES as readonly string[]).includes(value)
    ? (value as CardType)
    : "content";
}

const DEFAULT_TITLES: Record<CardType, string> = {
  overview: "Overview",
  case: "Case study",
  content: "Section",
  checkpoint: "Checkpoint",
  summary: "Summary",
};

/**
 * The cards in a lesson body, in order. Text before the first marker joins
 * the first card. A lesson without markers is one content card.
 */
export function splitCardMeta(markdown: string): CardMeta[] {
  const markers = [...markdown.matchAll(CARD_MARKER_LINE)];
  // Heading ids for the whole lesson, the same way the renderer makes them.
  const headings = fromMarkdown(markdown).children.filter(
    (n): n is Heading => n.type === "heading",
  );
  const ids = headingIds(headings);
  const keyFor = (start: number, end: number, i: number) => {
    const h = headings.findIndex((node) => {
      const at = node.position?.start.offset ?? -1;
      return at >= start && at < end;
    });
    return h >= 0 ? ids[h] : `card-${i + 1}`;
  };

  if (markers.length === 0) {
    return [
      {
        type: "content",
        title: firstHeading(markdown) ?? DEFAULT_TITLES.content,
        key: keyFor(0, markdown.length, 0),
      },
    ];
  }
  return markers.map((m, i) => {
    const start = i === 0 ? 0 : (m.index ?? 0);
    const end = markers[i + 1]?.index ?? markdown.length;
    const type = toCardType(m[1]);
    const title =
      type === "checkpoint" || type === "overview"
        ? DEFAULT_TITLES[type]
        : (firstHeading(markdown.slice(start, end)) ?? DEFAULT_TITLES[type]);
    return { type, title, key: keyFor(start, end, i) };
  });
}

function firstHeading(markdown: string): string | undefined {
  const m = /^##\s+(.+?)\s*#*\s*$/m.exec(markdown);
  return m ? m[1].replace(/[*_`]/g, "").trim() : undefined;
}

/**
 * Parses a ```checkpoint YAML block. Returns null if it is not a usable
 * question (needs a question, at least two options, exactly one correct).
 */
export function parseCheckpoint(source: string): CheckpointData | null {
  let raw: unknown;
  try {
    raw = parseYaml(source);
  } catch {
    return null;
  }
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const options = Array.isArray(r.options)
    ? r.options
        .filter((o): o is Record<string, unknown> => !!o && typeof o === "object")
        .map((o) => ({ text: String(o.text ?? "").trim(), correct: o.correct === true }))
        .filter((o) => o.text)
    : [];
  const question = typeof r.question === "string" ? r.question.trim() : "";
  if (!question || options.length < 2) return null;
  if (options.filter((o) => o.correct).length !== 1) return null;
  return {
    question,
    options,
    explanation: typeof r.explanation === "string" ? r.explanation.trim() : "",
  };
}
