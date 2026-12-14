/*
 * Mock exam rules that are not admin settings, and the defaults and limits
 * of the ones that are (Admin → Exam settings, table exam_settings). Safe
 * for server and browser code.
 */

/** Defaults, matching the database defaults (migration 20261223000000). */
export const DEFAULT_EXAM_SETTINGS = {
  questionCount: 100,
  durationMinutes: null as number | null,
  passMark: null as number | null,
  trueFalseShare: 25,
};

/** Limits the admin form and the database both enforce. */
export const EXAM_LIMITS = {
  questionCount: { min: 1, max: 300 },
  durationMinutes: { min: 1, max: 600 },
  passMark: { min: 1, max: 100 },
  trueFalseShare: { min: 0, max: 100 },
};

/**
 * Seconds after the deadline during which an answer still counts (network
 * delay). Later answers are refused and the attempt is submitted.
 */
export const MOCK_GRACE_SECONDS = 10;

/** Below this many seconds left, the timer turns amber. */
export const MOCK_TIMER_WARNING_SECONDS = 5 * 60;

/** Attempts shown in the history on the mock exam start screen. */
export const MOCK_HISTORY_LIMIT = 20;

/** Wrong answers listed per standard in the results breakdown. */
export const MOCK_REREAD_LINKS = 3;

/**
 * Fixed mock papers (Mock 1 … Mock 10). A mock question joins a paper with
 * `paper: N` in mock.yaml; a paper with no questions shows as "Being written".
 * Every paper can be taken as often as the student likes.
 */
export const MOCK_PAPERS = 10;
