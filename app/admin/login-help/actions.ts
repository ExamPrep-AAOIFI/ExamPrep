"use server";

import { refresh, revalidatePath } from "next/cache";
import { headers } from "next/headers";

import { adminLabel, logAccountHelp, userIdsByEmail } from "@/lib/admin/account-help";
import { getAdmin } from "@/lib/admin/auth";
import { logActivity } from "@/lib/admin/log";
import { findAuthUser } from "@/lib/login-help/data";
import { createAdminClient } from "@/lib/supabase/admin";

/*
 * Admin → Can't log in: handle a request by hand. Admins only (checked
 * here); every action is logged as `login_help`.
 */

type Result = { ok: boolean; message: string };

async function load(id: string) {
  const admin = await getAdmin();
  if (!admin) return { error: "Only admins can do this." } as const;
  const db = createAdminClient();
  if (!db) return { error: "The secret key isn't set up." } as const;
  const { data } = await db.from("login_help_requests").select("id, email").eq("id", id).maybeSingle();
  if (!data) return { error: "This request no longer exists." } as const;
  return { admin, db, request: data as { id: string; email: string } } as const;
}

async function done(db: NonNullable<ReturnType<typeof createAdminClient>>, adminId: string, id: string, email: string, change: string) {
  await logActivity(db, {
    actorId: adminId,
    action: "login_help",
    targetType: "login_help",
    targetId: id,
    targetLabel: email,
    details: { change },
  });
  revalidatePath("/admin/login-help");
  refresh();
}

async function origin(): Promise<string> {
  const h = await headers();
  return h.get("origin") ?? `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
}

/** Marks the account's email as confirmed (when the confirmation email never arrived). */
export async function confirmEmailFor(id: string): Promise<Result> {
  const ctx = await load(String(id));
  if ("error" in ctx) return { ok: false, message: ctx.error ?? "" };
  const user = await findAuthUser(ctx.db, ctx.request.email);
  if (!user) return { ok: false, message: "No account uses this email. They need to sign up." };
  if (user.email_confirmed_at) return { ok: true, message: "This email is already confirmed." };
  const { error } = await ctx.db.auth.admin.updateUserById(user.id, { email_confirm: true });
  if (error) return { ok: false, message: "Could not confirm it. Please try again." };
  await ctx.db.from("login_help_requests").update({ account_found: true, email_confirmed: true }).eq("id", ctx.request.id);
  await done(ctx.db, ctx.admin.id, ctx.request.id, ctx.request.email, "Email confirmed");
  return { ok: true, message: "Email confirmed. They can log in now." };
}

/** Emails a link to set a new password. */
export async function sendResetFor(id: string): Promise<Result> {
  const ctx = await load(String(id));
  if ("error" in ctx) return { ok: false, message: ctx.error ?? "" };
  const { error } = await ctx.db.auth.resetPasswordForEmail(ctx.request.email, {
    redirectTo: `${await origin()}/auth/callback?next=/reset-password`,
  });
  if (error) return { ok: false, message: "The link wasn't sent (the email service may be busy). Try again later." };
  await done(ctx.db, ctx.admin.id, ctx.request.id, ctx.request.email, "Reset link sent");
  return { ok: true, message: "Reset link sent." };
}

/** Closes the request, with an optional note for other admins. */
export async function markLoginHelpDone(id: string, note: string): Promise<Result> {
  const ctx = await load(String(id));
  if ("error" in ctx) return { ok: false, message: ctx.error ?? "" };
  const text = String(note ?? "").trim().slice(0, 500);
  const { error } = await ctx.db
    .from("login_help_requests")
    .update({ status: "done", handled_by: ctx.admin.id, handled_at: new Date().toISOString(), note: text || null })
    .eq("id", ctx.request.id);
  if (error) return { ok: false, message: "Could not save. Please try again." };
  const ids = await userIdsByEmail(ctx.db, [ctx.request.email]);
  await logAccountHelp(ctx.db, {
    adminId: ctx.admin.id,
    adminLabel: adminLabel(ctx.admin),
    userId: ids.get(ctx.request.email.trim().toLowerCase()) ?? null,
    userEmail: ctx.request.email,
    action: "request_done",
  });
  revalidatePath("/admin/users", "layout");
  await done(ctx.db, ctx.admin.id, ctx.request.id, ctx.request.email, "Marked done");
  return { ok: true, message: "Done." };
}
