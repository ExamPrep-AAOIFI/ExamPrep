"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth/profile";
import { USERNAME_PATTERN } from "@/lib/auth/username";
import {
  answerLive,
  createDuel,
  createTeamMatch,
  joinTeamMatch,
  leaveMatch,
  matchView,
  respondToDuel,
  startTeamMatch,
  switchTeam,
  type LiveAnswerResult,
  type MatchView,
} from "@/lib/challenge/live";
import { challengeRoutes } from "@/lib/challenge/routes";
import { answerRun, getRun, settleRun, startRun, type RunAnswerResult, type RunKind } from "@/lib/challenge/solo";
import { createAdminClient, MISSING_SECRET_MESSAGE } from "@/lib/supabase/admin";

/*
 * Challenges. Each Server Function checks who the user is, then works with
 * the admin client on rows that user takes part in (students can only read
 * these tables). Answers are graded here, never in the browser.
 */

export type FormState = { error?: string };

function revalidateChallenges() {
  revalidatePath(challengeRoutes.home, "layout");
}

async function signedIn() {
  const user = await getCurrentUser();
  const db = createAdminClient();
  return { user, db };
}

// ---- Solo runs -----------------------------------------------------------------

async function start(kind: RunKind): Promise<FormState> {
  const { user, db } = await signedIn();
  if (!user) redirect("/login");
  if (!db) return { error: MISSING_SECRET_MESSAGE };
  let target: string;
  try {
    const result = await startRun(db, user.id, kind);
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

export async function startSpeed(): Promise<FormState> {
  return start("speed");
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

// ---- Duels and team challenges ----------------------------------------------------------

export async function createDuelAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user, db } = await signedIn();
  if (!user) redirect("/login");
  if (!db) return { error: MISSING_SECRET_MESSAGE };
  const username = String(formData.get("username") ?? "").trim().replace(/^@/, "");
  if (!USERNAME_PATTERN.test(username)) return { error: "Type their username (3–20 letters, numbers or _)." };
  let target: string;
  try {
    const result = await createDuel(db, user.id, username);
    if (!result.ok) return { error: result.message };
    target = challengeRoutes.match(result.matchId);
  } catch (error) {
    console.error("[challenge] duel failed", { error });
    return { error: "The duel could not be created. Please try again." };
  }
  revalidateChallenges();
  redirect(target);
}

export async function createTeamAction(): Promise<FormState> {
  const { user, db } = await signedIn();
  if (!user) redirect("/login");
  if (!db) return { error: MISSING_SECRET_MESSAGE };
  let target: string;
  try {
    const result = await createTeamMatch(db, user.id);
    if (!result.ok) return { error: result.message };
    target = challengeRoutes.match(result.matchId);
  } catch (error) {
    console.error("[challenge] team failed", { error });
    return { error: "The team challenge could not be created. Please try again." };
  }
  revalidateChallenges();
  redirect(target);
}

export async function joinTeamAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user, db } = await signedIn();
  if (!user) redirect("/login");
  if (!db) return { error: MISSING_SECRET_MESSAGE };
  let target: string;
  try {
    const result = await joinTeamMatch(db, user.id, String(formData.get("code") ?? ""));
    if (!result.ok) return { error: result.message };
    target = challengeRoutes.match(result.matchId);
  } catch (error) {
    console.error("[challenge] join failed", { error });
    return { error: "You couldn't join. Please try again." };
  }
  revalidateChallenges();
  redirect(target);
}

type Simple = { ok: true } | { ok: false; message: string };

async function matchAction(fn: (db: NonNullable<ReturnType<typeof createAdminClient>>, userId: string) => Promise<Simple>): Promise<Simple> {
  const { user, db } = await signedIn();
  if (!user) return { ok: false, message: "Please log in again." };
  if (!db) return { ok: false, message: MISSING_SECRET_MESSAGE };
  try {
    const result = await fn(db, user.id);
    if (result.ok) revalidateChallenges();
    return result;
  } catch (error) {
    console.error("[challenge] match action failed", { error });
    return { ok: false, message: "Something went wrong. Please try again." };
  }
}

export async function respondToDuelAction(matchId: string, accept: boolean): Promise<Simple> {
  return matchAction((db, id) => respondToDuel(db, id, String(matchId), Boolean(accept)));
}

export async function switchTeamAction(matchId: string): Promise<Simple> {
  return matchAction((db, id) => switchTeam(db, id, String(matchId)));
}

export async function startTeamAction(matchId: string): Promise<Simple> {
  return matchAction((db, id) => startTeamMatch(db, id, String(matchId)));
}

export async function leaveMatchAction(matchId: string): Promise<void> {
  const result = await matchAction((db, id) => leaveMatch(db, id, String(matchId)));
  if (!result.ok) console.error("[challenge] leave failed", { message: result.message });
  redirect(challengeRoutes.home);
}

/** The match as this player may see it; also moves it on if time is up. */
export async function getMatchState(matchId: string): Promise<MatchView | null> {
  const { user, db } = await signedIn();
  if (!user || !db) return null;
  try {
    return await matchView(db, user.id, String(matchId));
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
    return await answerLive(db, user.id, String(matchId), position, display);
  } catch (error) {
    console.error("[challenge] live answer failed", { error });
    return { ok: false, message: "Your answer wasn't saved. Please try again." };
  }
}
