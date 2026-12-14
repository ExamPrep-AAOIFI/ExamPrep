/**
 * Practice rules, in one place: the review schedule, the daily review and
 * practice quizzes. Change them here only. Safe for server and browser code.
 */

/** Days until an item in each box is due again. */
export const BOX_INTERVALS: Record<number, number> = { 1: 1, 2: 3, 3: 7, 4: 14, 5: 30 };
export const FIRST_BOX = 1;
export const LAST_BOX = 5;

/** How many items the daily review holds (Profile → Daily review). */
export const REVIEW_SIZES = [5, 10, 20, 30] as const;
export type ReviewSize = (typeof REVIEW_SIZES)[number];
export const DEFAULT_REVIEW_SIZE: ReviewSize = 10;

/** Practice quiz choices. */
export const PRACTICE_SIZES = [10, 15, 20] as const;
export type PracticeSize = (typeof PRACTICE_SIZES)[number];
export const PRACTICE_DIFFICULTIES = ["mixed", "easy", "medium", "hard"] as const;
export type PracticeDifficulty = (typeof PRACTICE_DIFFICULTIES)[number];
export const PRACTICE_DIFFICULTY_LABELS: Record<PracticeDifficulty, string> = {
  mixed: "Mixed",
  easy: "Easy",
  medium: "Medium",
  hard: "Hard",
};

/** Flashcard buttons. Easy skips a box. */
export const CARD_RATINGS = ["again", "good", "easy"] as const;
export type CardRating = (typeof CARD_RATINGS)[number];

/** Most flashcards in one scheduled session (due cards first, then new ones). */
export const FLASHCARD_SESSION = 20;

/**
 * My mistakes: a wrong answer puts a question in box 1; two right answers in
 * a row take it past this box, and it leaves the list.
 */
export const MISTAKES_MAX_BOX = 2;
/** Questions in one "Retry these" session. */
export const MISTAKES_SESSION = 20;
