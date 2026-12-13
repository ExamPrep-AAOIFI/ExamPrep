/*
 * Challenge rules, in one place: daily challenge, speed round, duels and
 * team challenges. Change them here only. Safe for server and browser code.
 */

/** The daily challenge and the "day" of a challenge follow Malaysia time. */
export const CHALLENGE_TIME_ZONE = "Asia/Kuala_Lumpur";
export const CHALLENGE_TIME_ZONE_LABEL = "Malaysia time";

/** Points for a correct answer (all challenges). */
export const POINTS_PER_CORRECT = 10;

// ---- Daily challenge --------------------------------------------------------
/** Questions in the daily challenge (the same for everyone that day). */
export const DAILY_QUESTIONS = 5;

// ---- Speed round ------------------------------------------------------------
/** Length of a speed round. */
export const SPEED_ROUND_SECONDS = 60;
/** Questions drawn for one speed round (more than anyone can answer). */
export const SPEED_POOL_SIZE = 40;

// ---- Live (duel and team) ---------------------------------------------------
/** Questions in a duel or team challenge. */
export const LIVE_QUESTIONS = 7;
/** Seconds to answer each question. */
export const LIVE_SECONDS_PER_QUESTION = 20;
/** Most bonus points for answering fast (scaled by the time left). */
export const SPEED_BONUS_MAX = 5;
/** Countdown before the first question, and the pause between questions. */
export const LIVE_START_SECONDS = 5;
export const LIVE_GAP_SECONDS = 4;
/** An answer this late (network delay) still counts; later ones are refused. */
export const LIVE_GRACE_MS = 1500;
/** A duel invite expires after this long. */
export const DUEL_INVITE_SECONDS = 120;
/** Open duel invites one player may have at a time. */
export const DUEL_MAX_OPEN_INVITES = 3;
/** Players in a team challenge (both teams together). */
export const TEAM_MIN_PLAYERS = 2;
export const TEAM_MAX_PLAYERS = 10;
/** A team lobby closes if it hasn't started after this long. */
export const TEAM_LOBBY_MINUTES = 15;
/** Length of a team join code. */
export const TEAM_CODE_LENGTH = 6;
/** How often the match screen re-reads the state, with and without Realtime. */
export const LIVE_POLL_MS = { realtime: 15000, fallback: 2500 };

/** Rows on My challenges. */
export const MY_CHALLENGES_LIMIT = 30;

export const TEAM_NAMES = { a: "Team Emerald", b: "Team Gold" } as const;
export type TeamKey = keyof typeof TEAM_NAMES;

/** Points for a correct live answer: base plus a bonus for the time left. Pure. */
export function livePoints(correct: boolean, msLeft: number, msTotal: number): number {
  if (!correct) return 0;
  const share = Math.min(1, Math.max(0, msLeft / msTotal));
  return POINTS_PER_CORRECT + Math.round(SPEED_BONUS_MAX * share);
}
