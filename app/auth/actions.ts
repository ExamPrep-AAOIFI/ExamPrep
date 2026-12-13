"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { friendlyAuthError, NOT_CONFIGURED_ERROR } from "@/lib/auth/errors";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export type AuthFormState = {
  error?: string;
  success?: string;
  /** Values to put back in the form after an error (never the password). */
  values?: { name?: string; email?: string };
};

const MIN_PASSWORD_LENGTH = 8;
const MAX_NAME_LENGTH = 80;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export async function signUp(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const name = text(formData, "name");
  const email = text(formData, "email").toLowerCase();
  const password = formData.get("password");
  const values = { name, email };

  if (!name) {
    return { error: "Please enter your name.", values };
  }
  if (name.length > MAX_NAME_LENGTH) {
    return { error: `Please keep your name under ${MAX_NAME_LENGTH} characters.`, values };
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
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      // Read by the database trigger that creates the profile.
      data: { display_name: name },
      emailRedirectTo: `${await siteOrigin()}/auth/callback`,
    },
  });

  if (error) {
    return { error: friendlyAuthError(error), values };
  }

  // When email confirmation is turned off in Supabase, the user is signed in
  // straight away.
  if (data.session) {
    redirect("/profile");
  }

  return {
    success:
      "Check your email to confirm your account. Then come back and log in.",
  };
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

  if (error) {
    return { error: friendlyAuthError(error), values };
  }

  redirect("/profile");
}

export async function logOut() {
  if (getSupabaseEnv()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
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
