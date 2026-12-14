/** Shapes of the study content in content/<standard>/. See content/README.md. */

import type { CardMeta } from "./cards";

export type ContentStatus = "draft" | "in_review" | "approved" | "published";

export type Standard = {
  /** URL slug, from the folder name: "ss01-trading-in-currencies" → "ss01". */
  slug: string;
  folder: string;
  id: string;
  series: string;
  number: number;
  /** Short label, e.g. "SS 1". */
  label: string;
  title: string;
  arabicTitle?: string;
  theme?: number;
  themeTitle?: string;
  status: ContentStatus;
  lessonFiles: string[];
  keyPointsFile?: string;
  termsFile?: string;
};

export type TocItem = {
  id: string;
  text: string;
  /** 1 = part heading (group), 2 = section, 3 = sub-section. */
  level: 1 | 2 | 3;
};

export type LessonMeta = {
  id: string;
  order: number;
  title: string;
  covers: string[];
  status: ContentStatus;
  goals: string[];
  readingMinutes: number;
  /** Suggested study time: `estimated_minutes`, else the reading time. */
  estimatedMinutes: number;
};

export type Lesson = LessonMeta & {
  /** Markdown body, front matter removed. */
  body: string;
  toc: TocItem[];
  /** The lesson's cards, in order (see content/README.md, "Card format"). */
  cards: CardMeta[];
};

export type KeyPointSection = {
  title: string;
  points: string[];
};

export type KeyPoints = {
  title: string;
  status: ContentStatus;
  sections: KeyPointSection[];
};

export type TermCategory = "arabic" | "finance";

export type Term = {
  id: string;
  term: string;
  search: string[];
  arabic?: string;
  category: TermCategory;
  meaning: string;
  example?: string;
  nonExample?: string;
  /** Resolved name of the opposite term, if any. */
  opposite?: string;
  /** Clauses where the term appears in this standard. */
  clauses: string[];
  /** Resolved names of related terms. */
  related: { id: string; term: string }[];
  /** For a term shared from another standard's terms.yaml: that standard's slug. */
  home?: string;
};
