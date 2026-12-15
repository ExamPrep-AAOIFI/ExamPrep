/** Account help: labels, warning and ready-made messages (safe for server and browser code). */

export const ACCOUNT_HELP_ACTIONS = {
  reset_link: "Made a reset link",
  login_link: "Made a login link",
  confirm_email: "Confirmed email",
  disable: "Disabled account",
  enable: "Enabled account",
  request_done: "Marked request done",
} as const;

export type AccountHelpAction = keyof typeof ACCOUNT_HELP_ACTIONS;

export const LINK_WARNING =
  "Works like a key to this account. Send only to the verified owner, privately. Expires in about 1 hour.";

/** The address admins send these emails from. */
export const SUPPORT_EMAIL = "studyhub.cpss@gmail.com";

/** A short email to paste into Gmail, with the subject on the first line. */
export function readyMessage(kind: "recovery" | "magiclink", link: string, name?: string | null): string {
  const hello = name?.trim() ? `Hello ${name.trim()},` : "Hello,";
  const reset = kind === "recovery";
  return [
    `Subject: ${reset ? "Reset your StudyHub password" : "Your StudyHub login link"}`,
    "",
    hello,
    "",
    reset
      ? "You asked us for help getting into StudyHub. Open this link to choose a new password:"
      : "You asked us for help getting into StudyHub. Open this link to log in:",
    "",
    link,
    "",
    "This link expires in about 1 hour and works only once.",
    "",
    "If you didn't ask for this, you can ignore this email.",
    "",
    "Best wishes,",
    "The StudyHub team",
  ].join("\n");
}

/**
 * Our own link for a Supabase token: /auth/callback verifies the token
 * hash on our domain (verifyOtp), so it works on any device and never
 * depends on Supabase's redirect step.
 */
export function accountLink(origin: string, hashedToken: string, kind: "recovery" | "magiclink"): string {
  const params = new URLSearchParams({ token_hash: hashedToken, type: kind });
  if (kind === "recovery") params.set("next", "/reset-password");
  return `${origin}/auth/callback?${params.toString()}`;
}
