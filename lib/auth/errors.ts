import { isAuthError } from "@supabase/supabase-js";

/**
 * Turns a Supabase Auth error into a short, friendly message for students.
 * Never shows raw error text, which can be technical or confusing.
 */
export function friendlyAuthError(error: unknown): string {
  if (!isAuthError(error)) {
    return GENERIC_ERROR;
  }

  switch (error.code) {
    case "invalid_credentials":
      return "That email and password don't match. Check them and try again.";
    case "email_not_confirmed":
      return "Please confirm your email first. Open the link we sent you, then log in.";
    case "user_already_exists":
    case "email_exists":
      return "An account with this email already exists. Try logging in instead.";
    case "weak_password":
      // With leaked password protection on, Supabase refuses passwords
      // known from data leaks with reason "pwned".
      if (weakPasswordReasons(error).includes("pwned")) {
        return "That password has appeared in a data leak, so it isn't safe. Please choose a different one.";
      }
      return "That password is too weak. Use at least 8 characters, mixing letters and numbers.";
    case "email_address_invalid":
      return "That email address doesn't look right. Check it and try again.";
    case "over_email_send_rate_limit":
      return "We've sent too many emails recently. Please wait a few minutes and try again.";
    case "over_request_rate_limit":
      return "Too many attempts. Please wait a minute and try again.";
    case "signup_disabled":
    case "email_provider_disabled":
      return "Sign-ups are turned off at the moment. Please try again later.";
  }

  // Network problems: the request never reached Supabase.
  if (error.status === 0 || error.name === "AuthRetryableFetchError") {
    return "We couldn't reach the server. Check your internet connection and try again.";
  }

  return GENERIC_ERROR;
}

function weakPasswordReasons(error: unknown): string[] {
  const reasons = (error as { reasons?: unknown }).reasons;
  return Array.isArray(reasons) ? reasons.filter((r): r is string => typeof r === "string") : [];
}

const GENERIC_ERROR = "Something went wrong. Please try again.";

export const NOT_CONFIGURED_ERROR =
  "Accounts aren't set up yet: the app isn't connected to Supabase. Please try again later.";

/** Messages for the ?error= codes the auth callback sends to /login. */
export const LOGIN_NOTICES: Record<string, string> = {
  confirmed_elsewhere:
    "Your email is confirmed. Log in below with your email and password.",
  reset_other_device:
    "Please open the reset link on the same device and browser where you asked for it, or ask for a new link below.",
  confirm_failed:
    "We couldn't finish confirming your email automatically. If you opened the link on another device or browser, your email may already be confirmed: try logging in.",
  link_expired:
    "That link has expired or was already used. Try logging in, or ask for a new link.",
};
