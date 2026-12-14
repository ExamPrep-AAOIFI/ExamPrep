/*
 * "Choose your username": signed-in users without a username are sent to
 * /choose-username before using the app (see lib/supabase/proxy.ts). Once a
 * username is known, this cookie (holding the user's id) saves the proxy a
 * database lookup on every request.
 */

export const USERNAME_COOKIE = "sh-un";
export const CHOOSE_USERNAME_PATH = "/choose-username";

/** Pages a user without a username may still open. */
export const USERNAME_EXEMPT_PATHS = [
  CHOOSE_USERNAME_PATH,
  "/auth",
  "/api",
  "/disclaimer",
  "/privacy",
  "/terms",
  "/status",
  "/suspended",
  "/forgot-password",
  "/reset-password",
  "/login-help",
];

/*
 * First launch (round 2, Step B). Signed-in users who have not finished the
 * welcome steps (profiles.onboarded_at) are sent to /onboarding after
 * choosing a username. Signed-out visitors opening Home for the first time
 * see /welcome; the WELCOMED_COOKIE remembers that they have.
 */
export const ONBOARDING_PATH = "/onboarding";
export const WELCOME_PATH = "/welcome";
export const GUIDE_PATH = "/guide";
export const WELCOMED_COOKIE = "sh-welcomed";

/** Pages a user may open before finishing the welcome steps. */
export const ONBOARDING_EXEMPT_PATHS = [...USERNAME_EXEMPT_PATHS, ONBOARDING_PATH, WELCOME_PATH, GUIDE_PATH];
