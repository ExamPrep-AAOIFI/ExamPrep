/*
 * Dates in the student's own time zone, the countdown and streaks. Pure
 * functions (no database), so they are easy to test.
 */

import { FREEZE_EVERY_DAYS, MAX_FREEZES, STREAK_MIN_MINUTES } from "@/lib/progress/settings";

/** Whether `tz` is a time zone this runtime knows, e.g. "Asia/Tashkent". */
export function isValidTimeZone(tz: unknown): tz is string {
  if (typeof tz !== "string" || !tz || tz.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Today's date ("YYYY-MM-DD") in a time zone (UTC if unknown). */
export function todayIn(tz: string | null | undefined, now: Date = new Date()): string {
  const zone = isValidTimeZone(tz) ? tz : "UTC";
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

const DAY_MS = 86_400_000;
const toUtcDay = (date: string) => Date.parse(`${date}T00:00:00Z`);

/** The date `n` days after `date` (negative for before). */
export function addDays(date: string, n: number): string {
  return new Date(toUtcDay(date) + n * DAY_MS).toISOString().slice(0, 10);
}

/** Whole days from `today` to `target` (negative once it has passed). */
export function daysBetween(today: string, target: string): number {
  return Math.round((toUtcDay(target) - toUtcDay(today)) / DAY_MS);
}

/** "43 days to go", "Tomorrow", "Today", or "Passed 3 days ago". */
export function countdownLabel(days: number): string {
  if (days > 1) return `${days} days to go`;
  if (days === 1) return "Tomorrow";
  if (days === 0) return "Today";
  return `Passed ${-days} day${days === -1 ? "" : "s"} ago`;
}

export type ActivityDay = { day: string; minutes: number; goal_minutes: number };

export type StreakSummary = {
  minutesToday: number;
  /**
   * Active days in the current streak, ending today (or yesterday, if
   * today isn't met yet). Days saved by a freeze keep the streak going but
   * are not counted.
   */
  current: number;
  best: number;
  /** Today already counts towards the streak (any study). */
  metToday: boolean;
  /** Freezes held now (0 to MAX_FREEZES). */
  freezes: number;
  /** Days a freeze was used, newest first. */
  freezesUsed: string[];
  /** Days a freeze was earned, newest first. */
  freezesEarned: string[];
  /** Days with any study (for the calendar and the 30-day journey). */
  activeDays: string[];
  /** Today's minutes reached today's goal (separate from the streak). */
  goalMetToday: boolean;
};

/**
 * Kinder streaks with freezes. Any study keeps the streak: a day counts
 * once it has STREAK_MIN_MINUTES (the daily goal is a separate target,
 * shown as `goalMetToday`). Every `every` active days in a row earn a freeze (at most `max`
 * held). A missed day inside a streak uses a freeze if one is held, and
 * the streak goes on; otherwise the streak ends. Today never counts as
 * missed. Pure: worked out the same way from the stored days each time.
 */
export function summariseStreaks(
  days: ActivityDay[],
  today: string,
  rules: { every: number; max: number } = { every: FREEZE_EVERY_DAYS, max: MAX_FREEZES },
): StreakSummary {
  const met = new Set(days.filter((d) => d.minutes >= STREAK_MIN_MINUTES && d.day <= today).map((d) => d.day));
  const todayRow = days.find((d) => d.day === today);
  const minutesToday = todayRow?.minutes ?? 0;
  const metToday = met.has(today);
  const goalMetToday = todayRow != null && todayRow.minutes >= todayRow.goal_minutes;
  const sorted = [...met].sort();

  let streak = 0;
  let best = 0;
  let inRow = 0; // active days in a row, for earning
  let freezes = 0;
  const used: string[] = [];
  const earned: string[] = [];
  if (sorted.length) {
    for (let day = sorted[0]; day <= today; day = addDays(day, 1)) {
      if (met.has(day)) {
        streak++;
        inRow++;
        best = Math.max(best, streak);
        if (inRow % rules.every === 0 && freezes < rules.max) {
          freezes++;
          earned.push(day);
        }
      } else if (day !== today) {
        inRow = 0;
        if (streak > 0 && freezes > 0) {
          freezes--;
          used.push(day);
        } else {
          streak = 0;
        }
      }
    }
  }
  return {
    minutesToday,
    current: streak,
    best,
    metToday,
    freezes,
    freezesUsed: used.reverse(),
    freezesEarned: earned.reverse(),
    activeDays: sorted,
    goalMetToday,
  };
}
