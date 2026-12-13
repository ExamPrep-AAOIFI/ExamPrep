import "server-only";

import { readFileSync } from "node:fs";
import path from "node:path";
import { cache } from "react";
import { parse as parseYaml } from "yaml";

import { getAnyStandard, getLessons } from "@/lib/content/load";

import type { Difficulty, QuestionType } from "./types";

/*
 * Reads a lesson's question pool from content/<standard>/questions/.
 * Server only: these files hold the answers. Only lib/learning/ reads them,
 * and only prompts and option texts may be passed on before grading.
 */

export type QuizOption = { text: string; correct: boolean; why: string };

export type Question = {
  id: string;
  type: QuestionType;
  difficulty: Difficulty;
  clause: string;
  /** Key of the lesson part to re-read; see `sectionHeading`. */
  section: string;
  /** Heading id of that part in the lesson, if the file maps it. */
  sectionHeading?: string;
  prompt: string;
  explanation: string;
  /** true_false only. */
  answer?: boolean;
  /** All other types: exactly 4, one correct. */
  options: QuizOption[];
};

const TYPES: QuestionType[] = ["true_false", "mcq", "which_clause", "scenario"];
const LEVELS: Difficulty[] = ["easy", "medium", "hard"];

type Raw = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));

/**
 * The pool for lesson `position` (1-based) of a standard, or [] if none.
 * Reads unpublished standards too (staff pages); student routes check the
 * lesson is visible before they call this.
 */
export const getQuestions = cache((slug: string, position: number): Question[] => {
  const standard = getAnyStandard(slug);
  if (!standard || !Number.isInteger(position) || position < 1) return [];
  const file = path.join(
    process.cwd(),
    "content",
    standard.folder,
    "questions",
    `lesson-${String(position).padStart(2, "0")}.yaml`,
  );

  let raw: Raw;
  try {
    raw = parseYaml(readFileSync(file, "utf8")) as Raw;
  } catch {
    return [];
  }

  const sections = (raw.sections ?? {}) as Record<string, unknown>;
  const list = Array.isArray(raw.questions) ? (raw.questions as Raw[]) : [];

  return list.flatMap((q): Question[] => {
    const type = str(q.type) as QuestionType;
    const difficulty = str(q.difficulty) as Difficulty;
    if (!TYPES.includes(type) || !LEVELS.includes(difficulty)) return [];
    const section = str(q.section);
    const heading = sections[section];
    const options = Array.isArray(q.options)
      ? (q.options as Raw[]).map((o) => ({
          text: str(o.text),
          correct: o.correct === true,
          why: str(o.why),
        }))
      : [];
    if (type === "true_false" ? typeof q.answer !== "boolean" : options.length < 2) {
      return [];
    }
    return [
      {
        id: str(q.id),
        type,
        difficulty,
        clause: str(q.clause),
        section,
        sectionHeading: typeof heading === "string" ? heading : undefined,
        prompt: str(q.prompt),
        explanation: str(q.explanation),
        answer: type === "true_false" ? (q.answer as boolean) : undefined,
        options,
      },
    ];
  });
});

/**
 * How many questions a standard's lesson quizzes hold in total (a number
 * only, safe for any page: no question data leaves the server).
 */
export const getQuestionCount = cache((slug: string): number =>
  getLessons(slug).reduce((sum, _, i) => sum + getQuestions(slug, i + 1).length, 0),
);
