"use server";

import { refresh, revalidatePath } from "next/cache";
import { after } from "next/server";
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth/profile";
import { USERNAME_PATTERN } from "@/lib/auth/username";
import {
  answerLive,
  createDuel,
  createTeamMatch,
  duelOptions,
  findByUsername,
  leaveMatch,
  matchView,
  rematch,
  respondToMatch,
  startTeamMatch,
  type LessonChoice,
  type LiveAnswerResult,
  type MatchView,
} from "@/lib/challenge/live";
import { challengeRoutes } from "@/lib/challenge/routes";
import {
  createTeam,
  inviteToTeam,
  joinByCode,
  leaveTeam,
  removeFromTeam,
  respondToTeam,
} from "@/lib/challenge/teams";
import { answerRun, getRun, settleRun, startRun, type RunAnswerResult, type RunKind } from "@/lib/challenge/solo";
import { deliverPush } from "@/lib/push/deliver";
import { createAdminClient, MISSING_SECRET_MESSAGE } from "@/lib/supabase/admin";

/*
 * Challenges. Each Server Function checks who the user is, then works with
 * the admin client on rows that user takes part in (students can only read
 * these tables). Answers are graded here, never in the browser.
 */

export type FormState = { error?: string; done?: string };

/**
 * After the response: push any new notifications (invites, results) to the
 * students' devices. Never delays the person who acted.
 */
function pushLater(db: ReturnType<typeof createAdminClient>) {
  if (!db) return;
  after(async () => {
    try {
      await deliverPush(db);
    } catch (error) {
      console.error("[push] delivery failed", { error });
    }
  });
}

function revalidateChallenges() {
  revalidatePath(challengeRoutes.home, "layout");
}

async function signedIn() {
  const user = await getCurrentUser();
  const db = createAdminClient();
  return { user, db };
}

// ---- Solo runs -----------------------------------------------------------------

async function start(kind: RunKind, seconds?: number): Promise<FormState> {
  const { user, db } = await signedIn();
  if (!user) redirect("/login");
  if (!db) return { error: MISSING_SECRET_MESSAGE };
  let target: string;
  try {
    const result = await startRun(db, user.id, kind, seconds);
    if (!result.ok) return { error: result.message };
    target = result.run.submitted_at ? challengeRoutes.runResults(result.run.id) : challengeRoutes.run(result.run.id);
  } catch (error) {
    console.error("[challenge] start failed", { error });
    return { error: "The challenge could not be started. Please try again." };
  }
  revalidateChallenges();
  redirect(target);
}

export async function startDaily(): Promise<FormState> {
  return start("daily");
}

/** The length comes from the form; startRun accepts only SPEED_ROUND_LENGTHS. */
export async function startSpeed(_state: FormState, form: FormData): Promise<FormState> {
  const seconds = Number(form.get("seconds"));
  return start("speed", Number.isFinite(seconds) ? seconds : undefined);
}

export async function answerRunQuestion(runId: string, position: number, display: number): Promise<RunAnswerResult> {
  const { user, db } = await signedIn();
  if (!user) return { ok: false, message: "Please log in again." };
  if (!db) return { ok: false, message: MISSING_SECRET_MESSAGE };
  if (!Number.isInteger(position) || !Number.isInteger(display)) return { ok: false, message: "That option isn't valid." };
  try {
    const run = await getRun(db, user.id, String(runId));
    if (!run) return { ok: false, message: "This challenge could not be found." };
    // No revalidation here: it would re-render the run page mid-feedback.
    // finishRun() revalidates when the run ends.
    return await answerRun(db, user.id, run, position, display);
  } catch (error) {
    console.error("[challenge] answer failed", { error });
    return { ok: false, message: "Your answer wasn't saved. Please try again." };
  }
}

/** Ends a run (time up, or the last answer) and opens its results. */
export async function finishRun(runId: string): Promise<void> {
  const { user, db } = await signedIn();
  if (!user) redirect("/login");
  if (db) {
    const run = await getRun(db, user.id, String(runId));
    if (run) await settleRun(db, user.id, run);
  }
  revalidateChallenges();
  redirect(challengeRoutes.runResults(String(runId)));
}

// ---- Duels -------------------------------------------------------------------

type Db = NonNullable<ReturnType<typeof createAdminClient>>;
type Simple = { ok: true } | { ok: false; message: string };

function cleanUsername(raw: unknown): string | null {
  const username = String(raw ?? "").trim().replace(/^@/, "");
  return USERNAME_PATTERN.test(username) ? username : null;
}

export type DuelOptionsResult =
  | { ok: true; opponent: { name: string; username: string }; choices: LessonChoice[] }
  | { ok: false; message: string };

/** Step 1 of a duel: who, and which lessons you have both passed. */
export async function duelOptionsAction(rawUsername: string): Promise<DuelOptionsResult> {
  const { user, db } = await signedIn();
  if (!user) return { ok: false, message: "Please log in again." };
  if (!db) return { ok: false, message: MISSING_SECRET_MESSAGE };
  const username = cleanUsername(rawUsername);
  if (!username) return { ok: false, message: "Type their username (3–20 letters, numbers or _)." };
  try {
    const result = await duelOptions(db, user.id, username);
    if (!result.ok) return result;
    return { ok: true, opponent: { name: result.opponent.name, username: result.opponent.username }, choices: result.choices };
  } catch (error) {
    console.error("[challenge] duel options failed", { error });
    return { ok: false, message: "Something went wrong. Please try again." };
  }
}

function parseLessons(values: FormDataEntryValue[]): number[] {
  return values.map((v) => Number(v)).filter((n) => Number.isInteger(n) && n > 0);
}

export async function createDuelAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user, db } = await signedIn();
  if (!user) redirect("/login");
  if (!db) return { error: MISSING_SECRET_MESSAGE };
  const username = cleanUsername(formData.get("username"));
  if (!username) return { error: "Type their username (3–20 letters, numbers or _)." };
  let target: string;
  try {
    const result = await createDuel(db, user.id, {
      username,
      standard: String(formData.get("standard") ?? ""),
      lessons: parseLessons(formData.getAll("lessons")),
      count: Number(formData.get("count")),
    });
    if (!result.ok) return { error: result.message };
    target = challengeRoutes.match(result.matchId);
    pushLater(db);
  } catch (error) {
    console.error("[challenge] duel failed", { error });
    return { error: "The duel could not be created. Please try again." };
  }
  revalidateChallenges();
  redirect(target);
}

// ---- Teams -------------------------------------------------------------------

async function teamAction(fn: (db: Db, userId: string) => Promise<Simple>): Promise<Simple> {
  const { user, db } = await signedIn();
  if (!user) return { ok: false, message: "Please log in again." };
  if (!db) return { ok: false, message: MISSING_SECRET_MESSAGE };
  let result: Simple;
  try {
    result = await fn(db, user.id);
  } catch (error) {
    console.error("[teams] action failed", { error });
    return { ok: false, message: "Something went wrong. Please try again." };
  }
  if (result.ok) {
    pushLater(db);
    revalidateChallenges();
    refresh();
  }
  return result;
}

export async function createTeamAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user, db } = await signedIn();
  if (!user) redirect("/login");
  if (!db) return { error: MISSING_SECRET_MESSAGE };
  let target: string;
  try {
    const result = await createTeam(db, user.id, String(formData.get("name") ?? ""));
    if (!result.ok) return { error: result.message };
    target = challengeRoutes.team(result.teamId);
  } catch (error) {
    console.error("[teams] create failed", { error });
    return { error: "The team could not be created. Please try again." };
  }
  revalidateChallenges();
  redirect(target);
}

export async function inviteToTeamAction(teamId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const username = cleanUsername(formData.get("username"));
  if (!username) return { error: "Type their username (3–20 letters, numbers or _)." };
  const result = await teamAction(async (db, userId) => {
    const person = await findByUsername(db, username);
    if (!person) return { ok: false, message: "We couldn't find that username." };
    if (person.id === userId) return { ok: false, message: "You're already in the team." };
    return inviteToTeam(db, userId, String(teamId), person.id);
  });
  return result.ok ? { done: `Invite sent to @${username}.` } : { error: result.message };
}

export async function respondToTeamAction(teamId: string, accept: boolean): Promise<Simple> {
  return teamAction((db, id) => respondToTeam(db, id, String(teamId), Boolean(accept)));
}

export async function removeFromTeamAction(teamId: string, memberId: string): Promise<Simple> {
  return teamAction((db, id) => removeFromTeam(db, id, String(teamId), String(memberId)));
}

export async function leaveTeamAction(teamId: string): Promise<Simple> {
  const { user, db } = await signedIn();
  if (!user) redirect("/login");
  if (!db) return { ok: false, message: MISSING_SECRET_MESSAGE };
  const result = await leaveTeam(db, user.id, String(teamId));
  if (!result.ok) return result;
  revalidateChallenges();
  redirect(challengeRoutes.teams);
}

export async function joinTeamByCodeAction(code: string): Promise<FormState> {
  const { user, db } = await signedIn();
  if (!user) redirect("/login");
  if (!db) return { error: MISSING_SECRET_MESSAGE };
  let target: string;
  try {
    const result = await joinByCode(db, user.id, String(code));
    if (!result.ok) return { error: result.message };
    target = challengeRoutes.team(result.teamId);
  } catch (error) {
    console.error("[teams] join failed", { error });
    return { error: "You couldn't join the team. Please try again." };
  }
  revalidateChallenges();
  redirect(target);
}

export async function challengeTeamAction(homeTeamId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { user, db } = await signedIn();
  if (!user) redirect("/login");
  if (!db) return { error: MISSING_SECRET_MESSAGE };
  let target: string;
  try {
    const result = await createTeamMatch(db, user.id, {
      homeTeamId: String(homeTeamId),
      awayTeamName: String(formData.get("team") ?? ""),
      standard: String(formData.get("standard") ?? ""),
      count: Number(formData.get("count")),
    });
    if (!result.ok) return { error: result.message };
    target = challengeRoutes.match(result.matchId);
    pushLater(db);
  } catch (error) {
    console.error("[challenge] team match failed", { error });
    return { error: "The team challenge could not be created. Please try again." };
  }
  revalidateChallenges();
  redirect(target);
}

// ---- In a match --------------------------------------------------------------

/*
 * No revalidation in these: the match screen re-reads its own state, and a
 * re-render mid-round would reset it. Lists (hub, My challenges) are
 * dynamic and read fresh on every visit.
 */
async function matchAction(fn: (db: Db, userId: string) => Promise<Simple>): Promise<Simple> {
  const { user, db } = await signedIn();
  if (!user) return { ok: false, message: "Please log in again." };
  if (!db) return { ok: false, message: MISSING_SECRET_MESSAGE };
  try {
    return await fn(db, user.id);
  } catch (error) {
    console.error("[challenge] match action failed", { error });
    return { ok: false, message: "Something went wrong. Please try again." };
  }
}

export async function respondToMatchAction(matchId: string, accept: boolean): Promise<Simple> {
  return matchAction((db, id) => respondToMatch(db, id, String(matchId), Boolean(accept)));
}

export async function startTeamAction(matchId: string): Promise<Simple> {
  return matchAction((db, id) => startTeamMatch(db, id, String(matchId)));
}

export async function leaveMatchAction(matchId: string): Promise<void> {
  const result = await matchAction((db, id) => leaveMatch(db, id, String(matchId)));
  if (!result.ok) console.error("[challenge] leave failed", { message: result.message });
  revalidateChallenges();
  redirect(challengeRoutes.home);
}

export async function rematchAction(matchId: string): Promise<Simple> {
  const { user, db } = await signedIn();
  if (!user) redirect("/login");
  if (!db) return { ok: false, message: MISSING_SECRET_MESSAGE };
  let target: string;
  try {
    const result = await rematch(db, user.id, String(matchId));
    if (!result.ok) return result;
    target = challengeRoutes.match(result.matchId);
    pushLater(db);
  } catch (error) {
    console.error("[challenge] rematch failed", { error });
    return { ok: false, message: "The rematch could not be created. Please try again." };
  }
  revalidateChallenges();
  redirect(target);
}

/** The match as this player may see it; also moves it on if time is up. */
export async function getMatchState(matchId: string): Promise<MatchView | null> {
  const { user, db } = await signedIn();
  if (!user || !db) return null;
  try {
    const view = await matchView(db, user.id, String(matchId));
    // The match may have just finished (time up): push "results ready".
    if (view?.status === "finished") pushLater(db);
    return view;
  } catch (error) {
    console.error("[challenge] state failed", { error });
    return null;
  }
}

export async function answerLiveQuestion(matchId: string, position: number, display: number): Promise<LiveAnswerResult> {
  const { user, db } = await signedIn();
  if (!user) return { ok: false, message: "Please log in again." };
  if (!db) return { ok: false, message: MISSING_SECRET_MESSAGE };
  if (!Number.isInteger(position) || !Number.isInteger(display)) return { ok: false, message: "That option isn't valid." };
  try {
    const result = await answerLive(db, user.id, String(matchId), position, display);
    pushLater(db);
    return result;
  } catch (error) {
    console.error("[challenge] live answer failed", { error });
    return { ok: false, message: "Your answer wasn't saved. Please try again." };
  }
}
