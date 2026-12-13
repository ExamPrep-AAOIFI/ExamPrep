/** Shapes shared by the learning path and lesson quizzes. Safe for the browser. */

export type QuestionType = "true_false" | "mcq" | "which_clause" | "scenario";
export type Difficulty = "easy" | "medium" | "hard";

/** A lesson's place on the learning path, for one student. */
export type LessonStatus = "locked" | "ready" | "in_progress" | "passed";

export const LESSON_STATUS_LABELS: Record<LessonStatus, string> = {
  locked: "Locked",
  ready: "Ready",
  in_progress: "In progress",
  passed: "Passed",
};

/** A whole standard, for one student (Learn). */
export type StandardStatus = "not_started" | "in_progress" | "completed";

export const STANDARD_STATUS_LABELS: Record<StandardStatus, string> = {
  not_started: "Not started",
  in_progress: "In progress",
  completed: "Completed",
};

/**
 * What the browser gets for one quiz question before submitting: the
 * prompt and the option texts in display order. Never the answer, which
 * option is correct, the why notes, the explanation or the difficulty.
 */
export type QuizQuestionView = {
  type: QuestionType;
  prompt: string;
  options: string[];
};
