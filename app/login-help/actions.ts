"use server";

import { headers } from "next/headers";

import { findAuthUser, LOGIN_HELP_PER_EMAIL_PER_DAY, LOGIN_HELP_PER_HOUR } from "@/lib/login-help/data";
import { createAdminClient } from "@/lib/supabase/admin";

export type LoginHelpState = { error?: string; sent?: boolean; values?: { name?: string; email?: string; message?: string } };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** "Can't log in?": a request an admin handles by hand. Works signed out. */
export async function requestLoginHelp(_prev: LoginHelpState, formData: FormData): Promise<LoginHelpState> {
  const get = (k: string) => String(formData.get(k) ?? "").trim();
  const values = { name: get("name"), email: get("email").toLowerCase(), message: get("message") };
  // A hidden field people never fill in; bots often do.
  if (get("website")) return { sent: true };
  if (!EMAIL_PATTERN.test(values.email) || values.email.length > 254) {
    return { error: "Please enter the email you signed up with.", values };
  }
  if (values.name.length > 80) return { error: "Please keep your name under 80 characters.", values };
  if (values.message.length < 5) return { error: "Please tell us briefly what happens when you try to log in.", values };
  if (values.message.length > 1000) return { error: "Please keep your message under 1,000 characters.", values };

  const db = createAdminClient();
  if (!db) return { error: "Help requests aren't available right now. Please try again later.", values };

  const dayAgo = new Date(Date.now() - 24 * 3_600_000).toISOString();
  const hourAgo = new Date(Date.now() - 3_600_000).toISOString();
  const [mine, all] = await Promise.all([
    db.from("login_help_requests").select("id", { count: "exact", head: true }).ilike("email", values.email).gte("created_at", dayAgo),
    db.from("login_help_requests").select("id", { count: "exact", head: true }).gte("created_at", hourAgo),
  ]);
  if ((mine.count ?? 0) >= LOGIN_HELP_PER_EMAIL_PER_DAY) {
    return { error: "We already have your request. An admin will get back to you soon.", values };
  }
  if ((all.count ?? 0) >= LOGIN_HELP_PER_HOUR) {
    return { error: "We're getting many requests right now. Please try again in an hour.", values };
  }

  const account = await findAuthUser(db, values.email);
  const { error } = await db.from("login_help_requests").insert({
    email: values.email,
    name: values.name,
    message: values.message,
    account_found: account !== null,
    email_confirmed: Boolean(account?.email_confirmed_at),
  });
  if (error) {
    console.error("[login-help] insert failed", { code: error.code, message: error.message, ua: (await headers()).get("user-agent") });
    return { error: "Your request wasn't sent. Please try again.", values };
  }
  return { sent: true };
}
