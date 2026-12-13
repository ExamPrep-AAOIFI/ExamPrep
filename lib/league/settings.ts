/**
 * Weekly league rules, in one place (safe for server and browser code).
 * The week starts on Monday at 00:00 in LEAGUE_TIME_ZONE.
 */
export const LEAGUE_TIME_ZONE = "Asia/Kuala_Lumpur";
export const LEAGUE_TIME_ZONE_LABEL = "Malaysia time";

/** Daily challenge: points per correct answer. */
export const LEAGUE_DAILY_PER_CORRECT = 10;
/** Duels: for each finished duel, and extra for a win. */
export const LEAGUE_DUEL_FINISHED = 5;
export const LEAGUE_DUEL_WIN = 20;
/** Team challenges: for each finished one, and extra for the winning team. */
export const LEAGUE_TEAM_FINISHED = 10;
export const LEAGUE_TEAM_WIN = 10;
/** Speed round: the week's best score counts once (multiplied by this). */
export const LEAGUE_SPEED_BEST_FACTOR = 1;

/** Rows on the leaderboard (your own row is always shown). */
export const LEAGUE_TABLE_SIZE = 50;
/** Kept as "Last week's winners". */
export const LEAGUE_WINNERS = 3;

export type LeagueCounts = {
  daily_correct: number;
  speed_best: number;
  duels: number;
  duel_wins: number;
  teams: number;
  team_wins: number;
};

/** Points for one student's week. Pure. */
export function leaguePoints(c: LeagueCounts): number {
  return (
    c.daily_correct * LEAGUE_DAILY_PER_CORRECT +
    c.speed_best * LEAGUE_SPEED_BEST_FACTOR +
    c.duels * LEAGUE_DUEL_FINISHED +
    c.duel_wins * LEAGUE_DUEL_WIN +
    c.teams * LEAGUE_TEAM_FINISHED +
    c.team_wins * LEAGUE_TEAM_WIN
  );
}
