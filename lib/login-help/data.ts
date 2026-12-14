import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

/*
 * "Can't log in?" requests (public.login_help_requests). Only the server
 * touches the table, with the admin client: visitors send a request from
 * /login-help; admins handle it on /admin/login-help.
 */

export const LOGIN_HELP_PER_EMAIL_PER_DAY = 3;
export const LOGIN_HELP_PER_HOUR = 30;

export type LoginHelpRequest = {
  id: string;
  email: string;
  name: string;
  message: string;
  account_found: boolean;
  email_confirmed: boolean;
  status: "new" | "done";
  handled_at: string | null;
  note: string | null;
  created_at: string;
};

/** The auth account for an email, if any (the app is small, so a few pages cover everyone). */
export async function findAuthUser(db: SupabaseClient, email: string) {
  const target = email.trim().toLowerCase();
  for (let page = 1; page <= 10; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) return null;
    const hit = data.users.find((u) => u.email?.toLowerCase() === target);
    if (hit) return hit;
    if (data.users.length < 1000) return null;
  }
  return null;
}

export async function listLoginHelp(db: SupabaseClient, status: "new" | "done") {
  const { data, error } = await db
    .from("login_help_requests")
    .select("id, email, name, message, account_found, email_confirmed, status, handled_at, note, created_at")
    .eq("status", status)
    .order("created_at", { ascending: status === "new" })
    .limit(100);
  return { requests: (data ?? []) as LoginHelpRequest[], error };
}

export async function countNewLoginHelp(db: SupabaseClient): Promise<number> {
  const { count } = await db.from("login_help_requests").select("id", { count: "exact", head: true }).eq("status", "new");
  return count ?? 0;
}
