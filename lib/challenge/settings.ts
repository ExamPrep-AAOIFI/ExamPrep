/*
 * Challenge rules, in one place: daily challenge, speed round, duels and
 * team challenges. Change them here only. Safe for server and browser code.
 */

/** The daily challenge and the "day" of a challenge follow Malaysia time. */
export const CHALLENGE_TIME_ZONE = "Asia/Kuala_Lumpur";
export const CHALLENGE_TIME_ZONE_LABEL = "Malaysia time";

// ---- Daily challenge --------------------------------------------------------
/** Questions in the daily challenge (the same for everyone that day, from lessons they passed). */
export const DAILY_QUESTIONS = 5;
export const DAILY_POINTS_PER_CORRECT = 10;

// ---- Speed round ------------------------------------------------------------
/** Speed round lengths the student chooses from, and the default. */
export const SPEED_ROUND_LENGTHS = [60, 90, 120] as const;
export type SpeedRoundLength = (typeof SPEED_ROUND_LENGTHS)[number];
export const SPEED_ROUND_SECONDS: SpeedRoundLength = 60;
export function isSpeedRoundLength(n: number): n is SpeedRoundLength {
  return (SPEED_ROUND_LENGTHS as readonly number[]).includes(n);
}
/** Points per correct answer; a wrong answer costs nothing. */
export const SPEED_POINTS_PER_CORRECT = 1;
/**
 * Questions drawn for one speed round (more than anyone can answer in the
 * longest round). The weekly league scores speed rounds per minute, so the
 * longer rounds are not worth more there.
 */
export const SPEED_POOL_SIZE = 120;

// ---- Live (duel and team) ---------------------------------------------------
/** Question counts to choose from, and the default. */
export const LIVE_QUESTION_COUNTS = [5, 10, 15] as const;
export type LiveQuestionCount = (typeof LIVE_QUESTION_COUNTS)[number];
export const DEFAULT_LIVE_QUESTION_COUNT: LiveQuestionCount = 5;
/** Points for a correct live answer, before the speed bonus. */
export const LIVE_POINTS_PER_CORRECT = 10;
/** Seconds to answer each question. */
export const LIVE_SECONDS_PER_QUESTION = 20;
/** Most bonus points for answering fast (scaled by the time left). */
export const SPEED_BONUS_MAX = 5;
/** Countdown before the first question, and the pause between questions. */
export const LIVE_START_SECONDS = 3;
export const LIVE_GAP_SECONDS = 6;
/** An answer this late (network delay) still counts; later ones are refused. */
export const LIVE_GRACE_MS = 1500;
/** A duel invite expires after this long. */
export const DUEL_INVITE_SECONDS = 120;
/** Open duel invites one player may have at a time. */
export const DUEL_MAX_OPEN_INVITES = 3;
/** Team size (members, the creator included). */
export const TEAM_MIN_MEMBERS = 2;
export const TEAM_MAX_MEMBERS = 10;
/** Players each team needs in the lobby before the challenge can start. */
export const TEAM_MIN_PLAYERS_PER_SIDE = 2;
export const TEAM_NAME_LENGTH = { min: 3, max: 30 };
/** Random bytes in a team invite link (base64url: 4 characters per 3 bytes). */
export const TEAM_INVITE_CODE_BYTES = 12;
/** A team-vs-team lobby closes if it hasn't started after this long. */
export const TEAM_LOBBY_MINUTES = 15;
/** How often the match screen re-reads the state, with and without Realtime. */
export const LIVE_POLL_MS = { realtime: 15000, fallback: 2500 };

/** Rows on My challenges. */
export const MY_CHALLENGES_LIMIT = 30;

/** In a team challenge: "a" is the challenging team, "b" the challenged. */
export type TeamKey = "a" | "b";

/** Points for a correct live answer: base plus a bonus for the time left. Pure. */
export function livePoints(correct: boolean, msLeft: number, msTotal: number): number {
  if (!correct) return 0;
  const share = Math.min(1, Math.max(0, msLeft / msTotal));
  return LIVE_POINTS_PER_CORRECT + Math.round(SPEED_BONUS_MAX * share);
}
