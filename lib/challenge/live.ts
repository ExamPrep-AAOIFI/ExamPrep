import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { getStandard } from "@/lib/content/load";
import { isBlockedBetween } from "@/lib/friends/data";
import type { QuizQuestionView } from "@/lib/learning/types";

import {
  commonLessons,
  correctDisplay,
  drawChallenge,
  grade,
  lessonKey,
  lessonsByStandard,
  passedLessonKeys,
  resultOf,
  viewOf,
  type ChallengeResultItem,
  type QuestionRef,
} from "./pool";
import type { PlayerStatus } from "./scores";
import {
  DUEL_INVITE_SECONDS,
  DUEL_MAX_OPEN_INVITES,
  LIVE_GAP_SECONDS,
  LIVE_GRACE_MS,
  LIVE_QUESTION_COUNTS,
  LIVE_SECONDS_PER_QUESTION,
  LIVE_START_SECONDS,
  livePoints,
  TEAM_LOBBY_MINUTES,
  TEAM_MIN_PLAYERS_PER_SIDE,
  type TeamKey,
} from "./settings";
import { findTeamByName } from "./teams";

export type { PlayerStatus };

/*
 * Live matches: duels (two players) and team-vs-team challenges. Questions
 * come only from lessons every player passed. There is no game server: the
 * match moves on when every player has answered, or when any client (or
 * anyone opening the match) finds the question's time is up. Every move is
 * a conditional update on the current question, so two clients asking at
 * once move it only once. The server's clock decides; only the current
 * question reaches the browser, and its answer only after the player's own
 * answer (or once the round has closed).
 *
 * All functions take the admin client and a user the caller has checked
 * with getCurrentUser(); they act only on matches that user is in.
 */

type Db = SupabaseClient;

export type MatchKind = "duel" | "team";
export type MatchStatus = "lobby" | "live" | "finished" | "cancelled" | "expired";

export type MatchRow = {
  id: string;
  kind: MatchKind;
  host_id: string;
  standard: string;
  lessons: number[] | null;
  question_count: number;
  home_team_id: string | null;
  away_team_id: string | null;
  home_team_name: string | null;
  away_team_name: string | null;
  rematch_of: string | null;
  status: MatchStatus;
  questions: QuestionRef[];
  question_seconds: number;
  current_index: number;
  question_started_at: string | null;
  lobby_expires_at: string;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
};

export type PlayerRow = {
  match_id: string;
  user_id: string;
  team: TeamKey | null;
  status: PlayerStatus;
  score: number;
  correct: number;
  joined_at: string | null;
};

const MATCH_COLUMNS =
  "id, kind, host_id, standard, lessons, question_count, home_team_id, away_team_id, home_team_name, away_team_name, rematch_of, status, questions, question_seconds, current_index, question_started_at, lobby_expires_at, created_at, started_at, finished_at";
const PLAYER_COLUMNS = "match_id, user_id, team, status, score, correct, joined_at";

export type Result<T = object> = ({ ok: true } & T) | { ok: false; message: string };

const ms = (iso: string | null) => (iso ? new Date(iso).getTime() : 0);

// ---- Reading -------------------------------------------------------------------

export async function readMatch(db: Db, id: string): Promise<MatchRow | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data, error } = await db.from("matches").select(MATCH_COLUMNS).eq("id", id).maybeSingle();
  if (error) throw new Error(`Could not read the match: ${error.message}`);
  return data as MatchRow | null;
}

export async function readPlayers(db: Db, matchId: string): Promise<PlayerRow[]> {
  const { data, error } = await db.from("match_players").select(PLAYER_COLUMNS).eq("match_id", matchId);
  if (error) throw new Error(`Could not read the players: ${error.message}`);
  return (data ?? []) as PlayerRow[];
}

/** The match, if the user is in it (invited, playing, or once was). */
export async function matchForUser(
  db: Db,
  userId: string,
  id: string,
): Promise<{ match: MatchRow; players: PlayerRow[]; me: PlayerRow } | null> {
  const match = await readMatch(db, id);
  if (!match) return null;
  const players = await readPlayers(db, match.id);
  const me = players.find((p) => p.user_id === userId);
  return me ? { match, players, me } : null;
}

const joined = (players: PlayerRow[]) => players.filter((p) => p.status === "joined");

// ---- Moving the match on -------------------------------------------------------

async function answeredCount(db: Db, matchId: string, position: number): Promise<number> {
  const { count } = await db
    .from("match_answers")
    .select("user_id", { count: "exact", head: true })
    .eq("match_id", matchId)
    .eq("position", position);
  return count ?? 0;
}

/**
 * Brings the match up to date with the clock: expires an old lobby, and
 * moves past every question whose time is up (or that everyone answered).
 * A disconnected player still counts as playing (they may come back), so a
 * round waits for them only until its time is up.
 */
export async function settleMatch(db: Db, match: MatchRow, players?: PlayerRow[]): Promise<MatchRow> {
  let m = match;
  const now = Date.now();
  if (m.status === "lobby" && now > ms(m.lobby_expires_at)) {
    const { data } = await db
      .from("matches")
      .update({ status: "expired", finished_at: new Date().toISOString() })
      .eq("id", m.id)
      .eq("status", "lobby")
      .select(MATCH_COLUMNS)
      .maybeSingle();
    return (data as MatchRow | null) ?? (await readMatch(db, m.id)) ?? m;
  }
  if (m.status !== "live") return m;
  const playing = joined(players ?? (await readPlayers(db, m.id))).length;
  for (let guard = 0; m.status === "live" && guard <= m.questions.length; guard++) {
    const opens = ms(m.question_started_at);
    const closes = opens + m.question_seconds * 1000;
    const timeUp = now > closes + LIVE_GRACE_MS;
    const everyone = now >= opens && playing > 0 && (await answeredCount(db, m.id, m.current_index)) >= playing;
    if (!timeUp && !everyone && playing > 0) break;
    const closedAt = Math.min(now, closes);
    const last = m.current_index + 1 >= m.questions.length || playing === 0;
    const { data } = await db
      .from("matches")
      .update(
        last
          ? { status: "finished", finished_at: new Date(closedAt).toISOString() }
          : {
              current_index: m.current_index + 1,
              question_started_at: new Date(closedAt + LIVE_GAP_SECONDS * 1000).toISOString(),
            },
      )
      .eq("id", m.id)
      .eq("status", "live")
      .eq("current_index", m.current_index)
      .select(MATCH_COLUMNS)
      .maybeSingle();
    // Someone else moved it first: read where it is now.
    m = (data as MatchRow | null) ?? (await readMatch(db, m.id)) ?? m;
  }
  return m;
}

async function startLive(db: Db, matchId: string, extra: Record<string, unknown> = {}): Promise<boolean> {
  const now = Date.now();
  const { data } = await db
    .from("matches")
    .update({
      ...extra,
      status: "live",
      started_at: new Date(now).toISOString(),
      current_index: 0,
      question_started_at: new Date(now + LIVE_START_SECONDS * 1000).toISOString(),
    })
    .eq("id", matchId)
    .eq("status", "lobby")
    .select("id")
    .maybeSingle();
  return Boolean(data);
}

const validCount = (n: number) => (LIVE_QUESTION_COUNTS as readonly number[]).includes(n);
const countMessage = () => `Choose ${LIVE_QUESTION_COUNTS.join(", ")} questions.`;

// ---- Duels ---------------------------------------------------------------------

/** Usernames are unique ignoring case; `_` must not act as a wildcard. */
export async function findByUsername(db: Db, username: string): Promise<{ id: string; name: string; username: string } | null> {
  const clean = username.trim().replace(/^@/, "");
  if (!clean) return null;
  const escaped = clean.replace(/[\\%_]/g, (c) => `\\${c}`);
  const { data } = await db
    .from("profiles")
    .select("id, display_name, username")
    .ilike("username", escaped)
    .limit(1)
    .maybeSingle();
  if (!data) return null;
  const p = data as { id: string; display_name: string | null; username: string };
  return { id: p.id, name: p.display_name?.trim() || `@${p.username}`, username: p.username };
}

export type LessonChoice = { slug: string; label: string; title: string; lessons: number[] };

function choicesFrom(keys: Set<string>): LessonChoice[] {
  return Object.entries(lessonsByStandard(keys)).flatMap(([slug, lessons]) => {
    const s = getStandard(slug);
    return s ? [{ slug, label: s.label, title: s.title, lessons }] : [];
  });
}

/** The standards and lessons both players passed (what a duel may use). */
export async function duelOptions(
  db: Db,
  hostId: string,
  username: string,
): Promise<Result<{ opponent: { id: string; name: string; username: string }; choices: LessonChoice[] }>> {
  const opponent = await findByUsername(db, username);
  if (!opponent) return { ok: false, message: "We couldn't find that username." };
  if (opponent.id === hostId) return { ok: false, message: "Choose someone other than yourself." };
  if (await isBlockedBetween(db, hostId, opponent.id)) return { ok: false, message: "You can't challenge this person." };
  const choices = choicesFrom(commonLessons(await passedLessonKeys(db, [hostId, opponent.id])));
  return { ok: true, opponent, choices };
}

export async function createDuel(
  db: Db,
  hostId: string,
  input: { username: string; standard: string; lessons: number[]; count: number; rematchOf?: string },
): Promise<Result<{ matchId: string }>> {
  if (!validCount(input.count)) return { ok: false, message: countMessage() };
  const options = await duelOptions(db, hostId, input.username);
  if (!options.ok) return options;
  const allowed = new Set(options.choices.find((c) => c.slug === input.standard)?.lessons ?? []);
  const wanted = [...new Set(input.lessons)];
  if (wanted.length === 0 || wanted.some((n) => !allowed.has(n))) {
    return { ok: false, message: "Choose lessons you have both passed." };
  }
  const lessons = wanted.sort((a, b) => a - b);
  const { count: open } = await db
    .from("matches")
    .select("id", { count: "exact", head: true })
    .eq("host_id", hostId)
    .eq("kind", "duel")
    .eq("status", "lobby")
    .gt("lobby_expires_at", new Date().toISOString());
  if ((open ?? 0) >= DUEL_MAX_OPEN_INVITES) {
    return { ok: false, message: `You have ${DUEL_MAX_OPEN_INVITES} invites waiting. Wait for an answer, or for one to expire.` };
  }
  const questions = drawChallenge(input.count, new Set(lessons.map((n) => lessonKey(input.standard, n))));
  if (questions.length === 0) return { ok: false, message: "Those lessons have no questions yet." };
  const { data, error } = await db
    .from("matches")
    .insert({
      kind: "duel",
      host_id: hostId,
      standard: input.standard,
      lessons,
      question_count: questions.length,
      rematch_of: input.rematchOf ?? null,
      questions,
      question_seconds: LIVE_SECONDS_PER_QUESTION,
      lobby_expires_at: new Date(Date.now() + DUEL_INVITE_SECONDS * 1000).toISOString(),
    })
    .select("id")
    .single();
  if (error || !data) {
    console.error("[challenge] duel failed", { code: error?.code, message: error?.message });
    return { ok: false, message: "The duel could not be created. Please try again." };
  }
  const { error: playersError } = await db.from("match_players").insert([
    { match_id: data.id, user_id: hostId, status: "joined", joined_at: new Date().toISOString() },
    { match_id: data.id, user_id: options.opponent.id, status: "invited" },
  ]);
  if (playersError) {
    console.error("[challenge] duel players failed", { code: playersError.code, message: playersError.message });
    await db.from("matches").delete().eq("id", data.id);
    return { ok: false, message: "The duel could not be created. Please try again." };
  }
  return { ok: true, matchId: data.id };
}

// ---- Team vs team --------------------------------------------------------------

/**
 * The creator of `homeTeamId` challenges another team (by name). Every
 * member of both teams is invited to the lobby. The lessons are fixed at
 * the start: those every player in the lobby passed in `standard`.
 */
export async function createTeamMatch(
  db: Db,
  hostId: string,
  input: { homeTeamId: string; awayTeamName: string; standard: string; count: number; rematchOf?: string },
): Promise<Result<{ matchId: string }>> {
  if (!validCount(input.count)) return { ok: false, message: countMessage() };
  if (!getStandard(input.standard)) return { ok: false, message: "Choose a standard." };
  const { data: home } = await db.from("teams").select("id, name, creator_id").eq("id", input.homeTeamId).maybeSingle();
  if (!home || home.creator_id !== hostId) return { ok: false, message: "Only the team's creator can challenge another team." };
  const away = await findTeamByName(db, input.awayTeamName);
  if (!away) return { ok: false, message: "No team has that name." };
  if (away.id === home.id) return { ok: false, message: "Choose another team." };

  const { data: members } = await db
    .from("team_members")
    .select("team_id, user_id")
    .in("team_id", [home.id, away.id])
    .eq("status", "member");
  const list = (members ?? []) as { team_id: string; user_id: string }[];
  const homeIds = list.filter((m) => m.team_id === home.id).map((m) => m.user_id);
  // Someone in both teams plays for the challengers.
  const awayIds = list.filter((m) => m.team_id === away.id && !homeIds.includes(m.user_id)).map((m) => m.user_id);
  if (homeIds.length < TEAM_MIN_PLAYERS_PER_SIDE || awayIds.length < TEAM_MIN_PLAYERS_PER_SIDE) {
    return { ok: false, message: `Each team needs at least ${TEAM_MIN_PLAYERS_PER_SIDE} members.` };
  }
  const { data, error } = await db
    .from("matches")
    .insert({
      kind: "team",
      host_id: hostId,
      standard: input.standard,
      question_count: input.count,
      home_team_id: home.id,
      away_team_id: away.id,
      home_team_name: home.name,
      away_team_name: away.name,
      rematch_of: input.rematchOf ?? null,
      question_seconds: LIVE_SECONDS_PER_QUESTION,
      lobby_expires_at: new Date(Date.now() + TEAM_LOBBY_MINUTES * 60_000).toISOString(),
    })
    .select("id")
    .single();
  if (error || !data) {
    console.error("[challenge] team match failed", { code: error?.code, message: error?.message });
    return { ok: false, message: "The team challenge could not be created. Please try again." };
  }
  const now = new Date().toISOString();
  const rows = [
    ...homeIds.map((id) => ({
      match_id: data.id,
      user_id: id,
      team: "a",
      status: id === hostId ? "joined" : "invited",
      joined_at: id === hostId ? now : null,
    })),
    ...awayIds.map((id) => ({ match_id: data.id, user_id: id, team: "b", status: "invited", joined_at: null })),
  ];
  const { error: playersError } = await db.from("match_players").insert(rows);
  if (playersError) {
    console.error("[challenge] team players failed", { code: playersError.code, message: playersError.message });
    await db.from("matches").delete().eq("id", data.id);
    return { ok: false, message: "The team challenge could not be created. Please try again." };
  }
  return { ok: true, matchId: data.id };
}

export async function startTeamMatch(db: Db, userId: string, matchId: string): Promise<Result> {
  const found = await matchForUser(db, userId, matchId);
  if (!found || found.match.kind !== "team") return { ok: false, message: "This team challenge could not be found." };
  if (found.match.host_id !== userId) return { ok: false, message: "Only the challenging team's creator can start." };
  const match = await settleMatch(db, found.match, found.players);
  if (match.status !== "lobby") return { ok: false, message: "This team challenge has already started or closed." };
  const inLobby = joined(found.players);
  for (const side of ["a", "b"] as const) {
    if (inLobby.filter((p) => p.team === side).length < TEAM_MIN_PLAYERS_PER_SIDE) {
      return { ok: false, message: `Each team needs at least ${TEAM_MIN_PLAYERS_PER_SIDE} players in the lobby.` };
    }
  }
  const common = [...commonLessons(await passedLessonKeys(db, inLobby.map((p) => p.user_id)))].filter((k) =>
    k.startsWith(`${match.standard}:`),
  );
  const questions = drawChallenge(match.question_count, new Set(common));
  if (questions.length === 0) {
    const label = getStandard(match.standard)?.label ?? match.standard;
    return { ok: false, message: `No lesson of ${label} has been passed by every player in the lobby.` };
  }
  const lessons = common.map((k) => Number(k.split(":")[1])).sort((a, b) => a - b);
  const started = await startLive(db, matchId, { questions, lessons, question_count: questions.length });
  if (!started) return { ok: false, message: "This team challenge has already started or closed." };
  // Invited players who didn't join stay out of this match.
  await db.from("match_players").update({ status: "declined" }).eq("match_id", matchId).eq("status", "invited");
  return { ok: true };
}

// ---- Joining, leaving, rematch -------------------------------------------------

/** Accept (join the lobby) or decline. Accepting a duel starts it. */
export async function respondToMatch(db: Db, userId: string, matchId: string, accept: boolean): Promise<Result> {
  const found = await matchForUser(db, userId, matchId);
  if (!found) return { ok: false, message: "This challenge could not be found." };
  const match = await settleMatch(db, found.match, found.players);
  if (match.status !== "lobby") return { ok: false, message: "This invite has expired." };
  if (found.me.status === "joined") return accept ? { ok: true } : leaveMatch(db, userId, matchId);
  if (found.me.status !== "invited" && found.me.status !== "left") {
    return { ok: false, message: "You have already answered this invite." };
  }
  const { error } = await db
    .from("match_players")
    .update(accept ? { status: "joined", joined_at: new Date().toISOString() } : { status: "declined" })
    .eq("match_id", matchId)
    .eq("user_id", userId);
  if (error) return { ok: false, message: "Your answer wasn't saved. Please try again." };
  if (match.kind === "duel") {
    if (accept) await startLive(db, matchId);
    else
      await db
        .from("matches")
        .update({ status: "cancelled", finished_at: new Date().toISOString() })
        .eq("id", matchId)
        .eq("status", "lobby");
  }
  return { ok: true };
}

/**
 * Leave a lobby: a duel (or the team host leaving) is cancelled. Once a
 * match is live there is nothing to leave: a player who closes the page can
 * come back, and rounds missed meanwhile score 0.
 */
export async function leaveMatch(db: Db, userId: string, matchId: string): Promise<Result> {
  const found = await matchForUser(db, userId, matchId);
  if (!found) return { ok: false, message: "This challenge could not be found." };
  const { match, me } = found;
  if (match.status !== "lobby") return { ok: true };
  await db
    .from("match_players")
    .update({ status: me.status === "invited" ? "declined" : "left" })
    .eq("match_id", matchId)
    .eq("user_id", userId);
  if (match.kind === "duel" || match.host_id === userId) {
    await db
      .from("matches")
      .update({ status: "cancelled", finished_at: new Date().toISOString() })
      .eq("id", matchId)
      .eq("status", "lobby");
  }
  return { ok: true };
}

/** A new match with the same players (or teams), standard and settings. */
export async function rematch(db: Db, userId: string, matchId: string): Promise<Result<{ matchId: string }>> {
  const found = await matchForUser(db, userId, matchId);
  if (!found || found.match.status !== "finished") return { ok: false, message: "Rematch is available once the challenge is over." };
  const { match, players, me } = found;
  if (me.status !== "joined" && me.status !== "left") return { ok: false, message: "Only players can ask for a rematch." };
  const count = validCount(match.question_count) ? match.question_count : LIVE_QUESTION_COUNTS[0];
  if (match.kind === "duel") {
    const other = players.find((p) => p.user_id !== userId);
    const { data } = other
      ? await db.from("profiles").select("username").eq("id", other.user_id).maybeSingle()
      : { data: null };
    if (!data?.username) return { ok: false, message: "The other player can't be found." };
    return createDuel(db, userId, {
      username: data.username as string,
      standard: match.standard,
      lessons: match.lessons ?? [],
      count,
      rematchOf: match.id,
    });
  }
  const ids = [match.home_team_id, match.away_team_id].filter(Boolean) as string[];
  const { data: teams } = await db.from("teams").select("id, name, creator_id").in("id", ids);
  const list = (teams ?? []) as { id: string; name: string; creator_id: string }[];
  const mine = list.find((t) => t.creator_id === userId);
  const other = list.find((t) => t.id !== mine?.id);
  if (!mine || !other) return { ok: false, message: "Only a team's creator can ask for a rematch." };
  return createTeamMatch(db, userId, { homeTeamId: mine.id, awayTeamName: other.name, standard: match.standard, count, rematchOf: match.id });
}

// ---- Answering -----------------------------------------------------------------

export type LiveAnswerResult =
  | { ok: true; correct: boolean; points: number; correctIndex: number | null }
  | { ok: false; message: string };

export async function answerLive(
  db: Db,
  userId: string,
  matchId: string,
  position: number,
  display: number,
): Promise<LiveAnswerResult> {
  const found = await matchForUser(db, userId, matchId);
  if (!found || found.me.status !== "joined") return { ok: false, message: "You're not playing in this challenge." };
  const match = await settleMatch(db, found.match, found.players);
  const now = Date.now();
  const opens = ms(match.question_started_at);
  const total = match.question_seconds * 1000;
  if (match.status !== "live" || match.current_index !== position) return { ok: false, message: "Time is up for that question." };
  if (now < opens) return { ok: false, message: "The question hasn't opened yet." };
  if (now > opens + total + LIVE_GRACE_MS) return { ok: false, message: "Time is up for that question." };
  const ref = match.questions[position];
  const graded = ref ? grade(ref, display) : null;
  if (!ref || !graded) return { ok: false, message: "That option isn't valid." };
  const points = livePoints(graded.correct, opens + total - now, total);
  const { error } = await db.from("match_answers").insert({
    match_id: matchId,
    user_id: userId,
    position,
    answer: graded.stored,
    correct: graded.correct,
    points,
  });
  if (error) {
    if (error.code === "23505") return { ok: false, message: "You've already answered this question." };
    console.error("[challenge] live answer failed", { code: error.code, message: error.message });
    return { ok: false, message: "Your answer wasn't saved. Please try again." };
  }
  // The player's totals, from their answers (safe against double counting).
  const { data: rows } = await db.from("match_answers").select("correct, points").eq("match_id", matchId).eq("user_id", userId);
  const list = (rows ?? []) as { correct: boolean; points: number }[];
  await db
    .from("match_players")
    .update({ score: list.reduce((a, r) => a + r.points, 0), correct: list.filter((r) => r.correct).length })
    .eq("match_id", matchId)
    .eq("user_id", userId);
  await settleMatch(db, match);
  return { ok: true, correct: graded.correct, points, correctIndex: correctDisplay(ref) };
}

// ---- The browser's view --------------------------------------------------------

export type PlayerView = {
  userId: string;
  name: string;
  username: string | null;
  avatarUrl: string | null;
  team: TeamKey | null;
  status: PlayerStatus;
  score: number;
  correct: number;
  /** Has answered the current question (never what). */
  answered: boolean;
  isHost: boolean;
  isMe: boolean;
};

export type RoundResult = { userId: string; correct: boolean | null; points: number };

export type MatchView = {
  id: string;
  kind: MatchKind;
  status: MatchStatus;
  standardLabel: string;
  lessons: number[] | null;
  teamNames: Record<TeamKey, string> | null;
  isHost: boolean;
  /** Can ask for a rematch (duel players; team creators). */
  canRematch: boolean;
  myStatus: PlayerStatus;
  myTeam: TeamKey | null;
  players: PlayerView[];
  index: number;
  total: number;
  questionSeconds: number;
  /** ms since the epoch (server clock). */
  serverNow: number;
  opensAt: number | null;
  closesAt: number | null;
  lobbyExpiresAt: number;
  /** The current question, once it is open. */
  question: QuizQuestionView | null;
  /** My answer to the current question, with its result. */
  mine: { display: number; correct: boolean; points: number; correctIndex: number | null } | null;
  /** The round just closed: the answer, why, and every player's result. */
  previous: {
    index: number;
    prompt: string;
    correctText: string;
    explanation: string;
    clause: string;
    results: RoundResult[];
  } | null;
  /** When finished: every question with my answer, why notes and clauses. */
  review: ChallengeResultItem[] | null;
};

type ProfileBits = { id: string; display_name: string | null; username: string | null; avatar_url: string | null };
type AnswerBits = { user_id: string; position: number; answer: number | boolean | null; correct: boolean; points: number };

function storedToDisplay(ref: QuestionRef, answer: unknown): number {
  if (typeof answer === "boolean") return answer ? 0 : 1;
  return typeof answer === "number" ? ref.order.indexOf(answer) : -1;
}

const playerName = (p: ProfileBits | undefined) =>
  p?.display_name?.trim() || (p?.username ? `@${p.username}` : "Player");

/** The match as this player may see it (no answers before they answer). */
export async function matchView(db: Db, userId: string, matchId: string): Promise<MatchView | null> {
  const found = await matchForUser(db, userId, matchId);
  if (!found) return null;
  const match = await settleMatch(db, found.match, found.players);
  const players = match === found.match ? found.players : await readPlayers(db, match.id);
  const me = players.find((p) => p.user_id === userId)!;
  const finished = match.status === "finished";
  const live = match.status === "live";

  const answersQuery = db.from("match_answers").select("user_id, position, answer, correct, points").eq("match_id", match.id);
  const teamIds = [match.home_team_id, match.away_team_id].filter(Boolean) as string[];
  const [{ data: profiles }, { data: answers }, { data: teams }] = await Promise.all([
    db.from("profiles").select("id, display_name, username, avatar_url").in("id", players.map((p) => p.user_id)),
    // Live: only the current and previous rounds. Finished: everything.
    finished ? answersQuery : answersQuery.in("position", [match.current_index, match.current_index - 1]),
    teamIds.length
      ? db.from("teams").select("id, name, creator_id").in("id", teamIds)
      : Promise.resolve({ data: [] as { id: string; name: string; creator_id: string }[] }),
  ]);
  const byId = new Map(((profiles ?? []) as ProfileBits[]).map((p) => [p.id, p]));
  const rows = (answers ?? []) as AnswerBits[];
  const answeredNow = new Set(rows.filter((a) => a.position === match.current_index).map((a) => a.user_id));
  const teamList = (teams ?? []) as { id: string; name: string; creator_id: string }[];

  const now = Date.now();
  const opensAt = match.question_started_at ? ms(match.question_started_at) : null;
  const closesAt = opensAt ? opensAt + match.question_seconds * 1000 : null;
  const ref = live ? match.questions[match.current_index] : undefined;
  const myNow = live ? rows.find((a) => a.user_id === userId && a.position === match.current_index) : undefined;
  const played = players.filter((p) => p.status === "joined" || p.status === "left");

  // The round to show between questions (the last one once finished).
  const lastIndex = finished ? match.questions.length - 1 : match.current_index - 1;
  const lastRef = (live || finished) && lastIndex >= 0 ? match.questions[lastIndex] : undefined;
  let previous: MatchView["previous"] = null;
  if (lastRef) {
    const view = viewOf(lastRef);
    const c = correctDisplay(lastRef);
    const item = resultOf(lastRef, null);
    previous = {
      index: lastIndex,
      prompt: view.prompt,
      correctText: c === null ? "" : (view.options[c] ?? ""),
      explanation: item?.explanation ?? "",
      clause: item?.clause ?? "",
      results: played.map((p) => {
        const a = rows.find((r) => r.user_id === p.user_id && r.position === lastIndex);
        return { userId: p.user_id, correct: a ? a.correct : null, points: a?.points ?? 0 };
      }),
    };
  }

  const review = finished
    ? match.questions.flatMap((q) => {
        const i = match.questions.indexOf(q);
        const a = rows.find((r) => r.user_id === userId && r.position === i);
        const item = resultOf(q, a ? a.answer : null);
        return item ? [item] : [];
      })
    : null;

  const standard = getStandard(match.standard);
  const isPlayer = me.status === "joined" || me.status === "left";
  return {
    id: match.id,
    kind: match.kind,
    status: match.status,
    standardLabel: standard ? `${standard.label} · ${standard.title}` : match.standard,
    lessons: match.lessons,
    teamNames:
      match.kind === "team"
        ? {
            a: teamList.find((t) => t.id === match.home_team_id)?.name ?? match.home_team_name ?? "Challengers",
            b: teamList.find((t) => t.id === match.away_team_id)?.name ?? match.away_team_name ?? "Challenged",
          }
        : null,
    isHost: match.host_id === userId,
    canRematch: finished && isPlayer && (match.kind === "duel" || teamList.some((t) => t.creator_id === userId)),
    myStatus: me.status,
    myTeam: me.team,
    players: players.map((p) => {
      const profile = byId.get(p.user_id);
      return {
        userId: p.user_id,
        name: playerName(profile),
        username: profile?.username ?? null,
        avatarUrl: profile?.avatar_url ?? null,
        team: p.team,
        status: p.status,
        score: p.score,
        correct: p.correct,
        answered: answeredNow.has(p.user_id),
        isHost: p.user_id === match.host_id,
        isMe: p.user_id === userId,
      };
    }),
    index: match.current_index,
    total: match.questions.length || match.question_count,
    questionSeconds: match.question_seconds,
    serverNow: now,
    opensAt,
    closesAt,
    lobbyExpiresAt: ms(match.lobby_expires_at),
    question: ref && opensAt !== null && now >= opensAt ? viewOf(ref) : null,
    mine:
      myNow && ref
        ? { display: storedToDisplay(ref, myNow.answer), correct: myNow.correct, points: myNow.points, correctIndex: correctDisplay(ref) }
        : null,
    previous,
    review,
  };
}

// ---- Lists ---------------------------------------------------------------------

export type MatchSummary = { match: MatchRow; me: PlayerRow; players: PlayerRow[]; names: Record<string, string> };

/** The user's matches, newest first (settled, so old lobbies show as expired). */
export async function listMatches(db: Db, userId: string, limit: number): Promise<MatchSummary[]> {
  const { data: mine } = await db
    .from("match_players")
    .select(PLAYER_COLUMNS)
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  const rows = (mine ?? []) as PlayerRow[];
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.match_id);
  const [{ data: matches }, { data: everyone }] = await Promise.all([
    db.from("matches").select(MATCH_COLUMNS).in("id", ids),
    db.from("match_players").select(PLAYER_COLUMNS).in("match_id", ids),
  ]);
  const matchList = (matches ?? []) as MatchRow[];
  const all = (everyone ?? []) as PlayerRow[];
  const userIds = [...new Set(all.map((p) => p.user_id))];
  const { data: profiles } = await db.from("profiles").select("id, display_name, username, avatar_url").in("id", userIds);
  const names = Object.fromEntries(((profiles ?? []) as ProfileBits[]).map((p) => [p.id, playerName(p)]));
  const byId = new Map(matchList.map((m) => [m.id, m]));
  const out: MatchSummary[] = [];
  for (const me of rows) {
    const match = byId.get(me.match_id);
    if (!match) continue;
    const players = all.filter((p) => p.match_id === match.id);
    out.push({ match: await settleMatch(db, match, players), me, players, names });
  }
  return out;
}

export type PendingInvite = { matchId: string; kind: MatchKind; title: string; expiresAt: number };

/** Invites waiting for this user: duels and team-challenge lobbies. */
export async function pendingInvites(db: Db, userId: string): Promise<PendingInvite[]> {
  const { data } = await db.from("match_players").select("match_id").eq("user_id", userId).eq("status", "invited");
  const ids = ((data ?? []) as { match_id: string }[]).map((r) => r.match_id);
  if (ids.length === 0) return [];
  const { data: matches } = await db
    .from("matches")
    .select(MATCH_COLUMNS)
    .in("id", ids)
    .eq("status", "lobby")
    .gt("lobby_expires_at", new Date().toISOString())
    .order("created_at", { ascending: false });
  const list = (matches ?? []) as MatchRow[];
  if (list.length === 0) return [];
  const { data: hosts } = await db
    .from("profiles")
    .select("id, display_name, username, avatar_url")
    .in("id", list.map((m) => m.host_id));
  const hostById = new Map(((hosts ?? []) as ProfileBits[]).map((p) => [p.id, p]));
  return list.map((m) => ({
    matchId: m.id,
    kind: m.kind,
    title:
      m.kind === "duel"
        ? `${playerName(hostById.get(m.host_id))} challenged you to a duel`
        : `${m.home_team_name ?? "A team"} vs ${m.away_team_name ?? "your team"}`,
    expiresAt: ms(m.lobby_expires_at),
  }));
}
