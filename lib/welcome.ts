/*
 * Answers given before sign-up (/welcome), kept on the device until the new
 * account finishes /onboarding, which saves them. Browser only.
 */

import type { Goal, LearnerRole } from "@/lib/auth/profile-types";

const KEY = "studyhub:welcome";

export type WelcomeAnswers = { role?: LearnerRole; goal?: Goal };

export function readWelcome(): WelcomeAnswers {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") as WelcomeAnswers;
  } catch {
    return {};
  }
}

export function saveWelcome(answers: WelcomeAnswers) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...readWelcome(), ...answers }));
  } catch {
    // Storage blocked: onboarding simply asks again.
  }
}

export function clearWelcome() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
}

/** Remembers that this device has seen the welcome (read by the proxy). */
export function markWelcomed() {
  document.cookie = `sh-welcomed=1; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
}
