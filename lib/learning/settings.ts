/**
 * Lesson quiz rules, in one place. Change them here only.
 * (Full exam settings will come from the database later; see CLAUDE.md.)
 */

/** Share of correct answers needed to pass a lesson quiz (0–1). */
export const PASS_MARK = 0.8;

/** How many questions of each type one attempt draws. */
export const QUESTION_MIX = {
  true_false: 3,
  mcq: 7,
  which_clause: 2,
  scenario: 3,
} as const;

/** Questions per attempt: the sum of QUESTION_MIX. */
export const QUESTIONS_PER_ATTEMPT = Object.values(QUESTION_MIX).reduce(
  (sum, n) => sum + n,
  0,
);

/** The difficulty spread each attempt aims for (shares add up to 1). */
export const DIFFICULTY_TARGET = {
  easy: 0.2,
  medium: 0.45,
  hard: 0.35,
} as const;

/** Standard test: questions per attempt, drawn from all the standard's lessons with the same type mix (scaled) and difficulty target. */
export const STANDARD_TEST_QUESTIONS = 25;
/** Share of correct answers needed to pass a standard test (0–1). */
export const STANDARD_TEST_PASS_MARK = 0.8;
