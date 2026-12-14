"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth/profile";
import { getMockAttempt, gradeMockAttempt, saveMockAnswer, startMockAttempt, type SaveResult } from "@/lib/exam/attempts";
import { readExamSettings } from "@/lib/exam/config";
import { MOCK_PAPERS } from "@/lib/exam/settings";
import { practiceRoutes } from "@/lib/practice/routes";
import { createAdminClient, MISSING_SECRET_MESSAGE } from "@/lib/supabase/admin";

/*
 * Mock exams: start, save each answer as the student goes, submit. Each
 * checks who the user is, then writes with the admin client scoped to that
 * user (students can only read mock_attempts and mock_answers). The server
 * clock decides whether time is up. Mock exams never change lesson progress.
 */

function revalidateMock() {
  revalidatePath(practiceRoutes.mock, "layout");
  revalidatePath(practiceRoutes.home);
}

export type StartMockState = { error?: string };

/** Starts a mock exam (or reopens the open one) and opens it. `paper` in the form: a fixed paper, else a mixed mock. */
export async function startMock(_prev: StartMockState, formData: FormData): Promise<StartMockState> {
  const raw = Number(formData.get("paper"));
  const paper = Number.isInteger(raw) && raw >= 1 && raw <= MOCK_PAPERS ? raw : null;
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const db = createAdminClient();
  if (!db) return { error: MISSING_SECRET_MESSAGE };
  let target: string;
  try {
    const { settings } = await readExamSettings(db);
    const result = await startMockAttempt(db, user.id, settings, paper);
    if (!result.ok) return { error: result.message };
    target = practiceRoutes.mockExam(result.attempt.id);
  } catch (error) {
    console.error("[mock] start failed", { error });
    return { error: "The mock exam could not be started. Please try again." };
  }
  revalidateMock();
  redirect(target);
}

/** Saves one answer (display index, or null to clear) and its flag. */
export async function saveMockAnswerAction(
  attemptId: string,
  position: number,
  display: number | null,
  flagged: boolean,
): Promise<SaveResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "Please log in again." };
  const db = createAdminClient();
  if (!db) return { ok: false, message: MISSING_SECRET_MESSAGE };
  if (!Number.isInteger(position) || position < 0 || (display !== null && !Number.isInteger(display))) {
    return { ok: false, message: "That answer isn't valid." };
  }
  try {
    const attempt = await getMockAttempt(db, user.id, String(attemptId));
    if (!attempt) return { ok: false, message: "This mock exam could not be found." };
    const result = await saveMockAnswer(db, user.id, attempt, position, display, Boolean(flagged));
    if (!result.ok && result.ended) revalidateMock();
    return result;
  } catch (error) {
    console.error("[mock] save failed", { error });
    return { ok: false, message: "Your answer wasn't saved. Check your connection and try again." };
  }
}

/** Submits the exam (by the student, or by the timer) and opens the results. */
export async function submitMock(attemptId: string, auto: boolean): Promise<{ message: string } | undefined> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const db = createAdminClient();
  if (!db) return { message: MISSING_SECRET_MESSAGE };
  try {
    const attempt = await getMockAttempt(db, user.id, String(attemptId));
    if (!attempt) return { message: "This mock exam could not be found." };
    // The timer may say "auto" a little early; the server's clock decides.
    const timeUp = attempt.deadline_at != null && Date.now() >= new Date(attempt.deadline_at).getTime();
    const result = await gradeMockAttempt(db, user.id, attempt, Boolean(auto) && timeUp);
    if (!result.ok) return { message: result.message ?? "Your exam could not be submitted." };
  } catch (error) {
    console.error("[mock] submit failed", { error });
    return { message: "Something went wrong while submitting. Please try again." };
  }
  revalidateMock();
  redirect(practiceRoutes.mockResults(String(attemptId)));
}
