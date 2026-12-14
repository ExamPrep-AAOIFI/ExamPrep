/*
 * The CPSS study plan: every number in one place (round 2, Step C).
 * Built back from the exam date: Learn → Revise → Mock → Final days.
 */

/** Share of the time before the mock phase spent revising (the rest is learning). */
export const REVISE_SHARE = 0.15;
/** Mock phase: 2 weeks when the plan is short, 3 when there is time. */
export const MOCK_WEEKS_SHORT = 2;
export const MOCK_WEEKS_LONG = 3;
/** Plans at least this many weeks long get the longer mock phase. */
export const LONG_PLAN_WEEKS = 12;
/** The last days before the exam: light review only. */
export const FINAL_DAYS = 3;
/** The last full mock is suggested this many days before the exam. */
export const LAST_MOCK_DAYS_BEFORE = 4;

/** A week: 5 study days, 1 review day, 1 rest day (the student picks it). */
export const STUDY_DAYS_PER_WEEK = 5;
export const REST_DAYS = [0, 1, 2, 3, 4, 5, 6] as const; // 0 = Sunday … 6 = Saturday
export const DEFAULT_REST_DAY = 5; // Friday
export const REST_DAY_LABELS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

/** Time for one lesson's quiz, added to the lesson's reading time. */
export const QUIZ_MINUTES = 10;
/** Time for a standard test. */
export const STANDARD_TEST_MINUTES = 20;

/** Status bands: study time available ÷ study time needed. */
export const AHEAD_RATIO = 1.15;
export const ON_TRACK_RATIO = 1;
export const SLIGHTLY_BEHIND_RATIO = 0.85;

/** Registration reminders: days before the deadline. */
export const REGISTRATION_REMINDER_DAYS = [7, 1] as const;
