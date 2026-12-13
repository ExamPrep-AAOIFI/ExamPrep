/** Username rules, shared by the browser (live hints) and the server. */

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 20;
export const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,20}$/;

/** A hint for what is wrong with a username's shape, or null when it is fine. */
export function usernameProblem(name: string): string | null {
  if (name.length < USERNAME_MIN) return `At least ${USERNAME_MIN} characters.`;
  if (name.length > USERNAME_MAX) return `At most ${USERNAME_MAX} characters.`;
  if (!USERNAME_PATTERN.test(name)) return "Use only letters, numbers and _ (no spaces).";
  return null;
}

export type UsernameCheck = "available" | "taken" | "invalid" | "unknown";
