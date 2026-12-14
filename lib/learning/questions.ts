import "server-only";

import { readFileSync } from "node:fs";
import path from "node:path";
import { cache } from "react";
import { parse as parseYaml } from "yaml";

import { getAllStandards, getAnyStandard, getLessons, isVisibleToStudents } from "@/lib/content/load";
import { MOCK_PAPERS } from "@/lib/exam/settings";

import { FIXED_ORDER_MESSAGE, needsFixedOrder } from "./option-order";
import type { Difficulty, QuestionType } from "./types";

/*
 * Reads a lesson's question pool from content/<standard>/questions/, and a
 * standard's mock exam bank (questions/mock.yaml: the same schema, plus a
 * `lesson` on each question for the re-read link).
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
  /** False: show the options in their written order (A–D). Default true. */
  shuffleOptions: boolean;
  /** The lesson to re-read (mock questions; lesson pools use their own number). */
  lesson?: number;
  /** Mock questions only: the fixed paper (1–MOCK_PAPERS) it belongs to, if any. */
  paper?: number;
};

const TYPES: QuestionType[] = ["true_false", "mcq", "which_clause", "scenario"];
const LEVELS: Difficulty[] = ["easy", "medium", "hard"];

type Raw = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));

function questionsDir(slug: string): string | null {
  const standard = getAnyStandard(slug);
  return standard ? path.join(process.cwd(), "content", standard.folder, "questions") : null;
}

function readYaml(file: string): Raw | null {
  try {
    return parseYaml(readFileSync(file, "utf8")) as Raw;
  } catch {
    return null;
  }
}

const lessonFile = (position: number) => `lesson-${String(position).padStart(2, "0")}.yaml`;

/** One question file's questions; `headingFor` maps a section key to a heading id. */
function parseQuestions(raw: Raw, headingFor: (section: string, lesson?: number) => string | undefined): Question[] {
  const list = Array.isArray(raw.questions) ? (raw.questions as Raw[]) : [];
  return list.flatMap((q): Question[] => {
    const type = str(q.type) as QuestionType;
    const difficulty = str(q.difficulty) as Difficulty;
    if (!TYPES.includes(type) || !LEVELS.includes(difficulty)) return [];
    const section = str(q.section);
    const lesson = Number.isInteger(Number(q.lesson)) && Number(q.lesson) > 0 ? Number(q.lesson) : undefined;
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
        sectionHeading: headingFor(section, lesson),
        prompt: str(q.prompt),
        explanation: str(q.explanation),
        answer: type === "true_false" ? (q.answer as boolean) : undefined,
        options,
        shuffleOptions: q.shuffle_options !== false,
        lesson,
        paper: Number.isInteger(Number(q.paper)) && Number(q.paper) > 0 ? Number(q.paper) : undefined,
      },
    ];
  });
}

const sectionsOf = (raw: Raw | null) => ((raw?.sections ?? {}) as Record<string, unknown>);

/**
 * The pool for lesson `position` (1-based) of a standard, or [] if none.
 * Reads unpublished standards too (staff pages); student routes check the
 * lesson is visible before they call this.
 */
export const getQuestions = cache((slug: string, position: number): Question[] => {
  const dir = questionsDir(slug);
  if (!dir || !Number.isInteger(position) || position < 1) return [];
  const raw = readYaml(path.join(dir, lessonFile(position)));
  if (!raw) return [];
  const sections = sectionsOf(raw);
  return parseQuestions(raw, (section) => {
    const heading = sections[section];
    return typeof heading === "string" ? heading : undefined;
  });
});

/**
 * A standard's mock exam bank (questions/mock.yaml), or [] if none. Each
 * question's `section` is looked up in mock.yaml's own `sections:` map,
 * then in its lesson's question file.
 */
export const getMockQuestions = cache((slug: string): Question[] => {
  const dir = questionsDir(slug);
  if (!dir) return [];
  const raw = readYaml(path.join(dir, "mock.yaml"));
  if (!raw) return [];
  const own = sectionsOf(raw);
  return parseQuestions(raw, (section, lesson) => {
    const heading = own[section] ?? (lesson ? sectionsOf(readYaml(path.join(dir, lessonFile(lesson))))[section] : undefined);
    return typeof heading === "string" ? heading : undefined;
  });
});

/**
 * Build-time check of every published standard's question files: options
 * that refer to each other ("All of the above") need shuffle_options:
 * false, and mock questions need a lesson. Throws, failing the build.
 */
export function checkQuestionBanks(): void {
  const problems: string[] = [];
  for (const standard of getAllStandards().filter((s) => isVisibleToStudents(s.status))) {
    const pools: [string, Question[]][] = standard.lessonFiles.map((_, i) => [
      `questions/${lessonFile(i + 1)}`,
      getQuestions(standard.slug, i + 1),
    ]);
    pools.push(["questions/mock.yaml", getMockQuestions(standard.slug)]);
    for (const [file, questions] of pools) {
      for (const q of questions) {
        const where = `${standard.label} ${file}, ${q.id}`;
        if (q.type !== "true_false" && q.shuffleOptions && needsFixedOrder(q.options)) {
          problems.push(`${where}: ${FIXED_ORDER_MESSAGE}`);
        }
        if (file.endsWith("mock.yaml") && (!q.lesson || q.lesson > standard.lessonFiles.length)) {
          problems.push(`${where}: a mock question needs \`lesson:\` (a lesson of this standard).`);
        }
        if (q.paper !== undefined && q.paper > MOCK_PAPERS) {
          problems.push(`${where}: \`paper:\` must be 1 to ${MOCK_PAPERS}.`);
        }
      }
    }
  }
  if (problems.length) throw new Error(`Question check failed:\n- ${problems.join("\n- ")}`);
}

/**
 * How many questions a standard's lesson quizzes hold in total (a number
 * only, safe for any page: no question data leaves the server).
 */
export const getQuestionCount = cache((slug: string): number =>
  getLessons(slug).reduce((sum, _, i) => sum + getQuestions(slug, i + 1).length, 0),
);
