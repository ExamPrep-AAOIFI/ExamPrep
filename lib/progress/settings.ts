/*
 * Progress screen and streak freeze rules, in one place.
 */

/** One freeze is earned for every this many active days in a row. */
export const FREEZE_EVERY_DAYS = 7;
/** Most freezes a student can hold at once. */
export const MAX_FREEZES = 2;

/** Weeks in the streak calendar. */
export const CALENDAR_WEEKS = 4;
/** How many weak areas to show. */
export const WEAK_AREAS_LIMIT = 5;
/** A part needs at least this many answers to count as a weak area. */
export const WEAK_AREA_MIN_ANSWERS = 2;

/** Kinder streaks: any study keeps the streak (the daily goal is a separate target). */
export const STREAK_MIN_MINUTES = 1;

/** "30 Days with the Standards": study days to finish, and the milestones on the way. */
export const JOURNEY_DAYS = 30;
export const JOURNEY_MILESTONES = [7, 14, 30] as const;
/** The finished-journey card stays on Home this many days. */
export const JOURNEY_DONE_SHOW_DAYS = 3;

/** "Welcome back": a refresher is offered after this many days without study. */
export const WELCOME_BACK_AFTER_DAYS = 3;
