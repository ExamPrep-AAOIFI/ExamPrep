import "server-only";

import { randomInt } from "node:crypto";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { QuizQuestionView } from "@/lib/learning/types";

import { correctDisplay, drawChallenge, grade, viewOf, type QuestionRef } from "./pool";
import type { PlayerStatus } from "./scores";
import {
  DUEL_INVITE_SECONDS,
  DUEL_MAX_OPEN_INVITES,
  LIVE_GAP_SECONDS,
  LIVE_GRACE_MS,
  LIVE_QUESTIONS,
  LIVE_SECONDS_PER_QUESTION,
  LIVE_START_SECONDS,
  livePoints,
  TEAM_CODE_LENGTH,
  TEAM_LOBBY_MINUTES,
  TEAM_MAX_PLAYERS,
  TEAM_MIN_PLAYERS,
  type TeamKey,
} from "./settings";

/*
 * Live matches: duels (two players, by invite) and team challenges (2–10
 * players with a join code, two teams). There is no game server: the
 * match moves on when every player has answered, or when any player's
 * client (or anyone opening the match) finds the question's time is up.
 * Every move is a conditional update on the current question, so two
 * clients asking at once move it only once. The server's clock decides.
 *
 * All functions take the admin client and a user the caller has checked
 * with getCurrentUser(); they act only on matches that user is in.
 */

type Db = SupabaseClient;

export type MatchKind = "duel" | "team";
export type MatchStatus = "lobby" | "live" | "finished" | "cancelled" | "expired";
export type { PlayerStatus };

export type MatchRow = {
  id: string;
  kind: MatchKind;
  host_id: string;
  code: string | null;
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
  "id, kind, host_id, code, status, questions, question_seconds, current_index, question_started_at, lobby_expires_at, created_at, started_at, finished_at";
const PLAYER_COLUMNS = "match_id, user_id, team, status, score, correct, joined_at";

type Result<T = object> = ({ ok: true } & T) | { ok: false; message: string };

const ms = (iso: string | null) => (iso ? new Date(iso).getTime() : 0);

// ---- Reading ---------------------------------------------------------------------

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

// ---- Moving the match on ---------------------------------------------------------------

const joined = (players: PlayerRow[]) => players.filter((p) => p.status === "joined");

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

async function startLive(db: Db, matchId: string): Promise<void> {
  const now = Date.now();
  await db
    .from("matches")
    .update({
      status: "live",
      started_at: new Date(now).toISOString(),
      current_index: 0,
      question_started_at: new Date(now + LIVE_START_SECONDS * 1000).toISOString(),
    })
    .eq("id", matchId)
    .eq("status", "lobby");
}

function newMatch(kind: MatchKind, hostId: string, lobbySeconds: number, code: string | null) {
  return {
    kind,
    host_id: hostId,
    code,
    status: "lobby",
    questions: drawChallenge(LIVE_QUESTIONS),
    question_seconds: LIVE_SECONDS_PER_QUESTION,
    lobby_expires_at: new Date(Date.now() + lobbySeconds * 1000).toISOString(),
  };
}

// ---- Duels ---------------------------------------------------------------------

/** Usernames are unique ignoring case; `_` must not act as a wildcard. */
async function findByUsername(db: Db, username: string): Promise<{ id: string } | null> {
  const escaped = username.replace(/[\\%_]/g, (c) => `\\${c}`);
  const { data } = await db.from("profiles").select("id").ilike("username", escaped).limit(1).maybeSingle();
  return (data as { id: string } | null) ?? null;
}

export async function createDuel(db: Db, hostId: string, username: string): Promise<Result<{ matchId: string }>> {
  const opponent = await findByUsername(db, username);
  if (!opponent) return { ok: false, message: "We couldn't find that username." };
  if (opponent.id === hostId) return { ok: false, message: "Choose someone other than yourself." };
  const { count } = await db
    .from("matches")
    .select("id", { count: "exact", head: true })
    .eq("host_id", hostId)
    .eq("kind", "duel")
    .eq("status", "lobby")
    .gt("lobby_expires_at", new Date().toISOString());
  if ((count ?? 0) >= DUEL_MAX_OPEN_INVITES) {
    return { ok: false, message: `You have ${DUEL_MAX_OPEN_INVITES} invites waiting. Wait for an answer, or for one to expire.` };
  }
  const row = newMatch("duel", hostId, DUEL_INVITE_SECONDS, null);
  if (row.questions.length === 0) return { ok: false, message: "There are no questions yet." };
  const { data, error } = await db.from("matches").insert(row).select("id").single();
  if (error || !data) {
    console.error("[challenge] duel failed", { code: error?.code, message: error?.message });
    return { ok: false, message: "The duel could not be created. Please try again." };
  }
  const now = new Date().toISOString();
  const { error: playersError } = await db.from("match_players").insert([
    { match_id: data.id, user_id: hostId, status: "joined", joined_at: now },
    { match_id: data.id, user_id: opponent.id, status: "invited" },
  ]);
  if (playersError) {
    console.error("[challenge] duel players failed", { code: playersError.code, message: playersError.message });
    await db.from("matches").delete().eq("id", data.id);
    return { ok: false, message: "The duel could not be created. Please try again." };
  }
  return { ok: true, matchId: data.id };
}

/** Accept or decline a duel invite; accepting starts the duel. */
export async function respondToDuel(db: Db, userId: string, matchId: string, accept: boolean): Promise<Result> {
  const found = await matchForUser(db, userId, matchId);
  if (!found || found.match.kind !== "duel") return { ok: false, message: "This duel could not be found." };
  const match = await settleMatch(db, found.match, found.players);
  if (match.status !== "lobby") return { ok: false, message: "This invite has expired." };
  if (found.me.status !== "invited") return { ok: false, message: "You have already answered this invite." };
  const { error } = await db
    .from("match_players")
    .update(accept ? { status: "joined", joined_at: new Date().toISOString() } : { status: "declined" })
    .eq("match_id", matchId)
    .eq("user_id", userId)
    .eq("status", "invited");
  if (error) return { ok: false, message: "Your answer wasn't saved. Please try again." };
  if (accept) await startLive(db, matchId);
  else {
    await db
      .from("matches")
      .update({ status: "cancelled", finished_at: new Date().toISOString() })
      .eq("id", matchId)
      .eq("status", "lobby");
  }
  return { ok: true };
}

// ---- Team challenges -------------------------------------------------------------

// No 0/O, 1/I/L: easy to read out loud.
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function newCode(): string {
  return Array.from({ length: TEAM_CODE_LENGTH }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("");
}

export function normaliseCode(code: string): string {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export async function createTeamMatch(db: Db, hostId: string): Promise<Result<{ matchId: string }>> {
  for (let tries = 0; tries < 5; tries++) {
    const row = newMatch("team", hostId, TEAM_LOBBY_MINUTES * 60, newCode());
    if (row.questions.length === 0) return { ok: false, message: "There are no questions yet." };
    const { data, error } = await db.from("matches").insert(row).select("id").single();
    if (error?.code === "23505") continue; // The code is taken: try another.
    if (error || !data) {
      console.error("[challenge] team failed", { code: error?.code, message: error?.message });
      return { ok: false, message: "The team challenge could not be created. Please try again." };
    }
    await db
      .from("match_players")
      .insert({ match_id: data.id, user_id: hostId, team: "a", status: "joined", joined_at: new Date().toISOString() });
    return { ok: true, matchId: data.id };
  }
  return { ok: false, message: "The team challenge could not be created. Please try again." };
}

function smallerTeam(players: PlayerRow[]): TeamKey {
  const j = joined(players);
  return j.filter((p) => p.team === "a").length <= j.filter((p) => p.team === "b").length ? "a" : "b";
}

export async function joinTeamMatch(db: Db, userId: string, rawCode: string): Promise<Result<{ matchId: string }>> {
  const code = normaliseCode(rawCode);
  if (code.length !== TEAM_CODE_LENGTH) return { ok: false, message: `The code has ${TEAM_CODE_LENGTH} letters and numbers.` };
  const { data } = await db.from("matches").select(MATCH_COLUMNS).eq("code", code).eq("kind", "team").maybeSingle();
  if (!data) return { ok: false, message: "No team challenge has that code." };
  const players = await readPlayers(db, data.id);
  const match = await settleMatch(db, data as MatchRow, players);
  const me = players.find((p) => p.user_id === userId);
  if (me?.status === "joined") return { ok: true, matchId: match.id };
  if (match.status !== "lobby") return { ok: false, message: "That team challenge has already started or closed." };
  if (joined(players).length >= TEAM_MAX_PLAYERS) return { ok: false, message: `That team challenge is full (${TEAM_MAX_PLAYERS} players).` };
  const { error } = await db.from("match_players").upsert(
    { match_id: match.id, user_id: userId, team: smallerTeam(players), status: "joined", joined_at: new Date().toISOString() },
    { onConflict: "match_id,user_id" },
  );
  if (error) return { ok: false, message: "You couldn't join. Please try again." };
  return { ok: true, matchId: match.id };
}

export async function switchTeam(db: Db, userId: string, matchId: string): Promise<Result> {
  const found = await matchForUser(db, userId, matchId);
  if (!found || found.match.kind !== "team" || found.me.status !== "joined") return { ok: false, message: "You're not in this team challenge." };
  if (found.match.status !== "lobby") return { ok: false, message: "Teams are fixed once the challenge starts." };
  const team: TeamKey = found.me.team === "a" ? "b" : "a";
  await db.from("match_players").update({ team }).eq("match_id", matchId).eq("user_id", userId);
  return { ok: true };
}

export async function startTeamMatch(db: Db, userId: string, matchId: string): Promise<Result> {
  const found = await matchForUser(db, userId, matchId);
  if (!found || found.match.kind !== "team") return { ok: false, message: "This team challenge could not be found." };
  if (found.match.host_id !== userId) return { ok: false, message: "Only the host can start." };
  const match = await settleMatch(db, found.match, found.players);
  if (match.status !== "lobby") return { ok: false, message: "This team challenge has already started or closed." };
  const j = joined(found.players);
  if (j.length < TEAM_MIN_PLAYERS) return { ok: false, message: `At least ${TEAM_MIN_PLAYERS} players are needed.` };
  if (!j.some((p) => p.team === "a") || !j.some((p) => p.team === "b")) {
    return { ok: false, message: "Each team needs at least one player." };
  }
  await startLive(db, matchId);
  return { ok: true };
}

/** Leave a lobby or a live match. A host leaving a lobby closes it. */
export async function leaveMatch(db: Db, userId: string, matchId: string): Promise<Result> {
  const found = await matchForUser(db, userId, matchId);
  if (!found) return { ok: false, message: "This challenge could not be found." };
  const { match, me } = found;
  if (match.status === "finished" || match.status === "expired" || match.status === "cancelled") return { ok: true };
  await db
    .from("match_players")
    .update({ status: me.status === "invited" ? "declined" : "left" })
    .eq("match_id", matchId)
    .eq("user_id", userId);
  if (match.status === "lobby" && (match.host_id === userId || match.kind === "duel")) {
    await db
      .from("matches")
      .update({ status: "cancelled", finished_at: new Date().toISOString() })
      .eq("id", matchId)
      .eq("status", "lobby");
  } else if (match.status === "live") {
    await settleMatch(db, match);
  }
  return { ok: true };
}

// ---- Answering -------------------------------------------------------------------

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

// ---- The browser's view --------------------------------------------------------------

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

export type MatchView = {
  id: string;
  kind: MatchKind;
  status: MatchStatus;
  code: string | null;
  isHost: boolean;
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
  /** The previous question's correct option, for the pause between questions. */
  previous: { index: number; prompt: string; correctText: string; mine: { correct: boolean; points: number } | null } | null;
};

type ProfileBits = { id: string; display_name: string | null; username: string | null; avatar_url: string | null };

function storedToDisplay(ref: QuestionRef, answer: unknown): number {
  if (typeof answer === "boolean") return answer ? 0 : 1;
  return typeof answer === "number" ? ref.order.indexOf(answer) : -1;
}

/** The match as this player may see it (no answers before they answer). */
export async function matchView(db: Db, userId: string, matchId: string): Promise<MatchView | null> {
  const found = await matchForUser(db, userId, matchId);
  if (!found) return null;
  const match = await settleMatch(db, found.match, found.players);
  const players = match === found.match ? found.players : await readPlayers(db, match.id);
  const me = players.find((p) => p.user_id === userId)!;
  const visible = players;

  const ids = visible.map((p) => p.user_id);
  const [{ data: profiles }, { data: answers }] = await Promise.all([
    db.from("profiles").select("id, display_name, username, avatar_url").in("id", ids),
    db.from("match_answers").select("user_id, position, answer, correct, points").eq("match_id", match.id).in("position", [match.current_index, match.current_index - 1]),
  ]);
  const byId = new Map(((profiles ?? []) as ProfileBits[]).map((p) => [p.id, p]));
  const answerRows = (answers ?? []) as { user_id: string; position: number; answer: unknown; correct: boolean; points: number }[];
  const answeredNow = new Set(answerRows.filter((a) => a.position === match.current_index).map((a) => a.user_id));

  const now = Date.now();
  const opensAt = match.question_started_at ? ms(match.question_started_at) : null;
  const closesAt = opensAt ? opensAt + match.question_seconds * 1000 : null;
  const live = match.status === "live";
  const ref = match.questions[match.current_index];
  const myNow = answerRows.find((a) => a.user_id === userId && a.position === match.current_index);
  const prevRef = match.current_index > 0 ? match.questions[match.current_index - 1] : undefined;
  const myPrev = answerRows.find((a) => a.user_id === userId && a.position === match.current_index - 1);
  // After the last question, "previous" is the last one.
  const lastRef = match.status === "finished" ? match.questions[match.current_index] : prevRef;
  const lastIndex = match.status === "finished" ? match.current_index : match.current_index - 1;
  const myLast = match.status === "finished" ? myNow : myPrev;

  let previous: MatchView["previous"] = null;
  if (lastRef && lastIndex >= 0 && match.status !== "lobby") {
    const view = viewOf(lastRef);
    const c = correctDisplay(lastRef);
    previous = {
      index: lastIndex,
      prompt: view.prompt,
      correctText: c === null ? "" : view.options[c] ?? "",
      mine: myLast ? { correct: myLast.correct, points: myLast.points } : null,
    };
  }

  return {
    id: match.id,
    kind: match.kind,
    status: match.status,
    code: match.kind === "team" ? match.code : null,
    isHost: match.host_id === userId,
    myStatus: me.status,
    myTeam: me.team,
    players: visible.map((p) => {
      const profile = byId.get(p.user_id);
      return {
        userId: p.user_id,
        name: profile?.display_name?.trim() || (profile?.username ? `@${profile.username}` : "Player"),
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
    total: match.questions.length,
    questionSeconds: match.question_seconds,
    serverNow: now,
    opensAt,
    closesAt,
    lobbyExpiresAt: ms(match.lobby_expires_at),
    question: live && ref && opensAt !== null && now >= opensAt ? viewOf(ref) : null,
    mine:
      live && myNow && ref
        ? { display: storedToDisplay(ref, myNow.answer), correct: myNow.correct, points: myNow.points, correctIndex: correctDisplay(ref) }
        : null,
    previous,
  };
}

// ---- Lists -------------------------------------------------------------------------

export type MatchSummary = { match: MatchRow; me: PlayerRow; players: PlayerRow[] };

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
  const byId = new Map(((matches ?? []) as MatchRow[]).map((m) => [m.id, m]));
  const out: MatchSummary[] = [];
  for (const me of rows) {
    const match = byId.get(me.match_id);
    if (!match) continue;
    const players = ((everyone ?? []) as PlayerRow[]).filter((p) => p.match_id === match.id);
    out.push({ match: await settleMatch(db, match, players), me, players });
  }
  return out;
}

/** Duel invites waiting for this user. */
export async function pendingInvites(db: Db, userId: string): Promise<{ matchId: string; hostName: string; expiresAt: number }[]> {
  const { data } = await db.from("match_players").select("match_id").eq("user_id", userId).eq("status", "invited");
  const ids = ((data ?? []) as { match_id: string }[]).map((r) => r.match_id);
  if (ids.length === 0) return [];
  const { data: matches } = await db
    .from("matches")
    .select(MATCH_COLUMNS)
    .in("id", ids)
    .eq("status", "lobby")
    .gt("lobby_expires_at", new Date().toISOString());
  const list = (matches ?? []) as MatchRow[];
  if (list.length === 0) return [];
  const { data: hosts } = await db.from("profiles").select("id, display_name, username, avatar_url").in("id", list.map((m) => m.host_id));
  const byId = new Map(((hosts ?? []) as ProfileBits[]).map((p) => [p.id, p]));
  return list.map((m) => {
    const h = byId.get(m.host_id);
    return { matchId: m.id, hostName: h?.display_name?.trim() || (h?.username ? `@${h.username}` : "Someone"), expiresAt: ms(m.lobby_expires_at) };
  });
}
