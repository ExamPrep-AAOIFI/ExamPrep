import { JOURNEY_DAYS, JOURNEY_DONE_SHOW_DAYS, JOURNEY_MILESTONES, WELCOME_BACK_AFTER_DAYS } from "@/lib/progress/settings";
import { daysBetween } from "@/lib/profile/dates";

/*
 * "30 Days with the Standards" and "Welcome back": pure, from the days with
 * any study (StreakSummary.activeDays). A missed day never resets the
 * journey: it simply takes one more calendar day.
 */

export type Journey = {
  /** Study days so far, 0 to JOURNEY_DAYS. */
  day: number;
  total: number;
  milestones: { day: number; reached: boolean }[];
  /** The day the journey was finished, or null. */
  doneOn: string | null;
  /** Show on Home: in progress, or finished within JOURNEY_DONE_SHOW_DAYS. */
  show: boolean;
};

export function journeyOf(activeDays: string[], today: string): Journey {
  const sorted = [...activeDays].sort();
  const day = Math.min(sorted.length, JOURNEY_DAYS);
  const doneOn = sorted.length >= JOURNEY_DAYS ? sorted[JOURNEY_DAYS - 1] : null;
  return {
    day,
    total: JOURNEY_DAYS,
    milestones: JOURNEY_MILESTONES.map((m) => ({ day: m, reached: day >= m })),
    doneOn,
    show: doneOn === null || daysBetween(doneOn, today) <= JOURNEY_DONE_SHOW_DAYS,
  };
}

/** Days since the last study day before today, when it is long enough for "Welcome back"; else null. */
export function gapBeforeToday(activeDays: string[], today: string): number | null {
  const before = activeDays.filter((d) => d < today).sort();
  if (before.length === 0 || activeDays.includes(today)) return null;
  const gap = daysBetween(before[before.length - 1], today);
  return gap >= WELCOME_BACK_AFTER_DAYS ? gap : null;
}
