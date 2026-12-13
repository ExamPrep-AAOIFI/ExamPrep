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
];
