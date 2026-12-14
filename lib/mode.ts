/*
 * Two modes of StudyHub (safe for server and browser code):
 *   normal — read every standard freely, by number, and study the terms.
 *   cpss   — the CPSS exam pathway: its own Home ("Today"), the themed
 *            modules, quizzes, practice, challenges, streaks and the plan.
 * The mode follows the goal (Profile → Goal; "cpss" = the exam pathway).
 * It is mirrored in a readable cookie, so the menu and the look are right
 * from the first paint; <ModeSync> keeps the cookie in step with the profile.
 */

export type AppMode = "normal" | "cpss";

export const MODE_COOKIE = "sh-mode";
export const MODE_EVENT = "studyhub:mode";
/** Class on <html> while in CPSS mode (app/globals.css styles the header). */
export const MODE_CLASS = "mode-cpss";

export function modeFromGoal(goal: string | null | undefined): AppMode {
  return goal === "cpss" ? "cpss" : "normal";
}

/** Inline <head> script: sets the CPSS class before first paint. */
export const modeScript = `(function(){try{if(document.cookie.split("; ").indexOf(${JSON.stringify(`${MODE_COOKIE}=cpss`)})>-1)document.documentElement.classList.add(${JSON.stringify(MODE_CLASS)})}catch(e){}})()`;

/** The mode from the cookie (browser only). */
export function readMode(): AppMode {
  if (typeof document === "undefined") return "normal";
  return document.cookie.split("; ").includes(`${MODE_COOKIE}=cpss`) ? "cpss" : "normal";
}

/** Saves the mode in the cookie and on <html>, and tells the menus (browser only). */
export function applyMode(mode: AppMode): void {
  const secure = location.protocol === "https:" ? "; secure" : "";
  document.cookie =
    mode === "cpss"
      ? `${MODE_COOKIE}=cpss; path=/; max-age=31536000; samesite=lax${secure}`
      : `${MODE_COOKIE}=; path=/; max-age=0; samesite=lax${secure}`;
  document.documentElement.classList.toggle(MODE_CLASS, mode === "cpss");
  window.dispatchEvent(new Event(MODE_EVENT));
}
