import "server-only";

import { headers } from "next/headers";

import type { CurrentUser } from "@/lib/auth/profile";
import type { createAdminClient } from "@/lib/supabase/admin";

import type { AccountHelpAction } from "./account-help-labels";

/*
 * Admin → Users: helping people who can't log in. Links are made with the
 * secret key (server only) and copied by the admin; the app sends no email.
 * Every action goes into public.account_help_log (never the link itself).
 */

type AdminDb = NonNullable<ReturnType<typeof createAdminClient>>;

/**
 * Where links send people: the production domain on Vercel
 * (VERCEL_PROJECT_PRODUCTION_URL is set on every deployment, previews too),
 * else this request's own address (local work).
 */
export async function linkOrigin(): Promise<string> {
  const production = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (production) return `https://${production.replace(/^https?:\/\//, "").replace(/\/+$/, "")}`;
  const h = await headers();
  const origin = h.get("origin");
  if (origin) return origin;
  return `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
}

/** How an admin is named in the log: @username, else their email. */
export function adminLabel(admin: CurrentUser): string {
  return admin.username ? `@${admin.username}` : (admin.email ?? admin.id);
}

/** Adds a row to the account help log. Call only after getAdmin(). Never throws. */
export async function logAccountHelp(
  db: AdminDb,
  entry: { adminId: string; adminLabel: string; userId: string | null; userEmail: string; action: AccountHelpAction },
): Promise<void> {
  const { error } = await db.from("account_help_log").insert({
    admin_id: entry.adminId,
    admin_label: entry.adminLabel.slice(0, 300),
    user_id: entry.userId,
    user_email: entry.userEmail.slice(0, 300),
    action: entry.action,
  });
  if (error) console.error("[admin] account help log failed", { code: error.code, message: error.message });
}

export type AccountHelpEntry = {
  id: string;
  adminLabel: string;
  userId: string | null;
  userEmail: string;
  action: AccountHelpAction;
  createdAt: string;
};

/** Recent log entries, read with the admin's own client (RLS: admins only). */
export async function recentAccountHelp(
  db: { from: AdminDb["from"] },
  limit = 15,
): Promise<{ entries: AccountHelpEntry[]; error: boolean }> {
  const { data, error } = await db
    .from("account_help_log")
    .select("id, admin_label, user_id, user_email, action, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) return { entries: [], error: true };
  return {
    entries: ((data ?? []) as Record<string, unknown>[]).map((r) => ({
      id: String(r.id),
      adminLabel: String(r.admin_label ?? ""),
      userId: typeof r.user_id === "string" ? r.user_id : null,
      userEmail: String(r.user_email ?? ""),
      action: r.action as AccountHelpAction,
      createdAt: String(r.created_at),
    })),
    error: false,
  };
}

export type AuthStatus = { emailConfirmed: boolean; disabled: boolean };

/** Email confirmed and Auth ban for these accounts (admins only, checked in the database). */
export async function authStatuses(
  db: { rpc: AdminDb["rpc"] },
  ids: string[],
): Promise<Map<string, AuthStatus>> {
  const map = new Map<string, AuthStatus>();
  if (ids.length === 0) return map;
  const { data, error } = await db.rpc("admin_auth_status", { p_ids: ids });
  if (error) {
    console.error("[admin] auth status failed", { code: error.code, message: error.message });
    return map;
  }
  const now = Date.now();
  for (const r of (data ?? []) as Record<string, unknown>[]) {
    const banned = typeof r.banned_until === "string" ? Date.parse(r.banned_until) : NaN;
    map.set(String(r.id), {
      emailConfirmed: Boolean(r.email_confirmed_at),
      disabled: Number.isFinite(banned) && banned > now,
    });
  }
  return map;
}

/** One pass over the Auth users: email (lower case) → user id, for the given emails. */
export async function userIdsByEmail(db: AdminDb, emails: string[]): Promise<Map<string, string>> {
  const wanted = new Set(emails.map((e) => e.trim().toLowerCase()));
  const found = new Map<string, string>();
  if (wanted.size === 0) return found;
  for (let page = 1; page <= 10 && found.size < wanted.size; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) break;
    for (const u of data.users) {
      const email = u.email?.toLowerCase();
      if (email && wanted.has(email)) found.set(email, u.id);
    }
    if (data.users.length < 1000) break;
  }
  return found;
}
