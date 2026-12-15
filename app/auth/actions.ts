"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

import { cleanName } from "@/lib/clean-name";
import { friendlyAuthError, NOT_CONFIGURED_ERROR } from "@/lib/auth/errors";
import { usernameProblem } from "@/lib/auth/username";
import { USERNAME_COOKIE } from "@/lib/auth/username-gate";
import { modeFromGoal } from "@/lib/mode";
import { setModeCookie } from "@/lib/mode-server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export type AuthFormState = {
  error?: string;
  success?: string;
  /** Values to put back in the form after an error (never the password). */
  values?: { name?: string; username?: string; email?: string };
  /** The account exists but its email isn't confirmed yet: offer to resend the link. */
  needsConfirm?: boolean;
};

const MIN_PASSWORD_LENGTH = 8;
const MAX_NAME_LENGTH = 80;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SIGNUP_SUCCESS = "Check your email to confirm your account. Then come back and log in.";

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export async function signUp(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const name = cleanName(text(formData, "name"));
  const username = text(formData, "username");
  const email = text(formData, "email").toLowerCase();
  const password = formData.get("password");
  const values = { name, username, email };

  if (!name) {
    return { error: "Please enter your name.", values };
  }
  if (name.length > MAX_NAME_LENGTH) {
    return { error: `Please keep your name under ${MAX_NAME_LENGTH} characters.`, values };
  }
  const usernameError = usernameProblem(username);
  if (usernameError) {
    return { error: `Username: ${usernameError}`, values };
  }
  if (!EMAIL_PATTERN.test(email)) {
    return { error: "Please enter a valid email address.", values };
  }
  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
    return {
      error: `Your password needs at least ${MIN_PASSWORD_LENGTH} characters.`,
      values,
    };
  }
  if (!getSupabaseEnv()) {
    return { error: NOT_CONFIGURED_ERROR, values };
  }

  const supabase = await createClient();
  // Checked again here; the sign-up trigger also refuses a taken name
  // (storing none, so the app asks for one after the first login).
  const { data: available, error: checkError } = await supabase.rpc("username_available", {
    name: username,
  });
  if (!checkError && available === false) {
    return { error: "That username is taken or not allowed. Try another one.", values };
  }

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      // Read by the database trigger that creates the profile.
      data: { display_name: name, username },
      emailRedirectTo: `${await siteOrigin()}/auth/callback`,
    },
  });

  // An email that already has an account gets the same answer as a new one,
  // so the form never tells anyone whether an email is registered (L6 in
  // docs/testing/test-log.md). The success screen tells people who already
  // have an account what to do. Supabase answers such a sign-up either with
  // one of these codes or as if it worked (a user with no identities, and no
  // email is sent).
  if (error && (error.code === "user_already_exists" || error.code === "email_exists")) {
    return { success: SIGNUP_SUCCESS };
  }
  if (error) {
    return { error: friendlyAuthError(error), values };
  }
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    return { success: SIGNUP_SUCCESS };
  }

  // When email confirmation is turned off in Supabase, the user is signed in
  // straight away.
  if (data.session) {
    redirect("/profile");
  }

  return { success: SIGNUP_SUCCESS };
}

export async function logIn(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = text(formData, "email").toLowerCase();
  const password = formData.get("password");
  const values = { email };

  if (!EMAIL_PATTERN.test(email)) {
    return { error: "Please enter a valid email address.", values };
  }
  if (typeof password !== "string" || !password) {
    return { error: "Please enter your password.", values };
  }
  if (!getSupabaseEnv()) {
    return { error: NOT_CONFIGURED_ERROR, values };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  // A suspended account is banned in Supabase Auth.
  if (error?.code === "user_banned") {
    redirect("/suspended");
  }
  if (error) {
    return { error: friendlyAuthError(error), values, needsConfirm: error.code === "email_not_confirmed" };
  }

  // The app's mode follows the goal: set it now so the menu is right at once.
  const { data: signedIn } = await supabase.auth.getUser();
  if (signedIn.user) {
    const { data: profile } = await supabase.from("profiles").select("goal").eq("id", signedIn.user.id).maybeSingle();
    await setModeCookie(modeFromGoal(profile?.goal));
  }
  redirect("/profile");
}

/** Sends the confirmation link again (log in page, after "Please confirm your email first"). */
export async function resendConfirmation(emailInput: string): Promise<{ ok: boolean; message: string }> {
  const email = String(emailInput ?? "").trim().toLowerCase();
  if (!EMAIL_PATTERN.test(email)) return { ok: false, message: "Please enter a valid email address." };
  if (!getSupabaseEnv()) return { ok: false, message: NOT_CONFIGURED_ERROR };
  const supabase = await createClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: { emailRedirectTo: `${await siteOrigin()}/auth/callback` },
  });
  if (error) return { ok: false, message: friendlyAuthError(error) };
  return { ok: true, message: "We've sent a new link. Open it on this device; check your spam folder too." };
}

/** "Forgot password?": emails a link that opens /reset-password. */
export async function requestPasswordReset(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = text(formData, "email").toLowerCase();
  if (!EMAIL_PATTERN.test(email)) return { error: "Please enter a valid email address.", values: { email } };
  if (!getSupabaseEnv()) return { error: NOT_CONFIGURED_ERROR, values: { email } };
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${await siteOrigin()}/auth/callback?next=/reset-password`,
  });
  if (error) return { error: friendlyAuthError(error), values: { email } };
  // The same answer whether or not the email has an account.
  return {
    success:
      "If this email has a StudyHub account, we've sent a link to set a new password. Open it on this device; check your spam folder too.",
  };
}

/** Sets a new password after the reset link signed the user in. */
export async function setNewPassword(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const password = formData.get("password");
  const confirm = formData.get("confirm");
  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
    return { error: `Your password needs at least ${MIN_PASSWORD_LENGTH} characters.` };
  }
  if (password !== confirm) return { error: "The two passwords don't match." };
  if (!getSupabaseEnv()) return { error: NOT_CONFIGURED_ERROR };
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) {
    return { error: "This reset link has expired. Ask for a new one from \u201cForgot password?\u201d." };
  }
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    return {
      error:
        error.code === "same_password"
          ? "That's your current password. Choose a new one."
          : friendlyAuthError(error),
    };
  }
  redirect("/profile?password=updated");
}

export async function logOut() {
  if (getSupabaseEnv()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  (await cookies()).delete(USERNAME_COOKIE);
  await setModeCookie("normal");
  redirect("/");
}

/** The site's own address (for example https://cpss-prep.vercel.app). */
async function siteOrigin(): Promise<string> {
  const headerList = await headers();
  const origin = headerList.get("origin");
  if (origin) {
    return origin;
  }
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host");
  const protocol = headerList.get("x-forwarded-proto") ?? "https";
  return `${protocol}://${host}`;
}
