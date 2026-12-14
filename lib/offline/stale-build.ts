/*
 * A new version of StudyHub went live while this page was open. The page's
 * Server Functions belong to the old build, so the server no longer
 * recognises them ("answer not saved"). The fix is a reload: work saved on
 * the server (quiz and exam attempts) is kept. Browser only.
 */

import { unstable_isUnrecognizedActionError } from "next/navigation";

export const UPDATED_KEY = "studyhub:updated";

export type UpdateReason = "update" | "answer";

export function isStaleBuildError(error: unknown): boolean {
  return unstable_isUnrecognizedActionError(error);
}

/** Reloads into the new version; the next page shows a short note. */
export function reloadForNewVersion(reason: UpdateReason = "update") {
  try {
    sessionStorage.setItem(UPDATED_KEY, reason);
  } catch {
    // The note is lost; the reload still happens.
  }
  window.location.reload();
}

/** Handles a failed Server Function call: true when it reloaded for a new version. */
export function recoverFromStaleBuild(error: unknown, reason: UpdateReason = "answer"): boolean {
  if (!isStaleBuildError(error)) return false;
  reloadForNewVersion(reason);
  return true;
}
