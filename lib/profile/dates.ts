/*
 * Dates in the student's own time zone, the countdown and streaks. Pure
 * functions (no database), so they are easy to test.
 */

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
  /** Days in a row with the goal met, ending today (or yesterday, if today isn't met yet). */
  current: number;
  best: number;
  metToday: boolean;
};

/** A day counts when its minutes reach that day's goal. */
export function summariseStreaks(days: ActivityDay[], today: string): StreakSummary {
  const met = new Set(days.filter((d) => d.minutes >= d.goal_minutes).map((d) => d.day));
  const minutesToday = days.find((d) => d.day === today)?.minutes ?? 0;
  const metToday = met.has(today);

  let current = 0;
  let cursor = metToday ? today : addDays(today, -1);
  while (met.has(cursor)) {
    current++;
    cursor = addDays(cursor, -1);
  }

  let best = 0;
  let run = 0;
  let previous: string | null = null;
  for (const day of [...met].sort()) {
    run = previous && addDays(previous, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    previous = day;
  }
  return { minutesToday, current, best: Math.max(best, current), metToday };
}
