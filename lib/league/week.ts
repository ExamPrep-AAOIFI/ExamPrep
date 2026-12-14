import { LEAGUE_TIME_ZONE } from "./settings";

/** Minutes the zone is ahead of UTC at this instant. Pure. */
function offsetMinutes(at: number, zone: string): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    })
      .formatToParts(new Date(at))
      .map((p) => [p.type, p.value]),
  );
  const local = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute);
  return Math.round((local - Math.floor(at / 60000) * 60000) / 60000);
}

/** The local date ("YYYY-MM-DD") in the zone. */
function localDate(at: number, zone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(at));
}

/** 00:00 of a local date in the zone, as a UTC instant. */
function midnight(date: string, zone: string): number {
  const guess = Date.parse(`${date}T00:00:00Z`);
  return guess - offsetMinutes(guess, zone) * 60000;
}

export type LeagueWeek = { start: string; from: Date; to: Date };

/** The league week containing `at` (Monday 00:00 to the next Monday), or `back` weeks earlier. */
export function leagueWeek(at = Date.now(), back = 0, zone = LEAGUE_TIME_ZONE): LeagueWeek {
  const today = localDate(at, zone);
  const day = new Date(`${today}T00:00:00Z`);
  const sinceMonday = (day.getUTCDay() + 6) % 7;
  day.setUTCDate(day.getUTCDate() - sinceMonday - 7 * back);
  const start = day.toISOString().slice(0, 10);
  const next = new Date(day);
  next.setUTCDate(next.getUTCDate() + 7);
  return { start, from: new Date(midnight(start, zone)), to: new Date(midnight(next.toISOString().slice(0, 10), zone)) };
}
