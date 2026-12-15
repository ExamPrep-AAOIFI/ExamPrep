"use server";

import { refresh, revalidatePath } from "next/cache";

import { adminLabel, linkOrigin, logAccountHelp } from "@/lib/admin/account-help";
import { accountLink } from "@/lib/admin/account-help-labels";
import { getAdmin } from "@/lib/admin/auth";
import { getAdminUser, UUID } from "@/lib/admin/data";
import { adminRoutes } from "@/lib/admin/routes";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/*
 * Admin → Users → account help. Admins only: every action checks the role
 * again here (a hidden button is not security). Links are made with the
 * secret key and returned to the admin, who copies and sends them by hand:
 * nothing here sends an email. Each action is written to account_help_log,
 * never the link itself.
 */

export type LinkResult = { ok: true; link: string } | { ok: false; error: string };
export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

const FORBIDDEN = "Not allowed (403): only admins can do this.";
const NO_SECRET =
  "The server needs SUPABASE_SECRET_KEY for this (Vercel → Settings → Environment Variables).";

async function context(id: string) {
  if (!getSupabaseEnv()) return { error: "Supabase is not set up." } as const;
  const admin = await getAdmin();
  if (!admin) return { error: FORBIDDEN } as const;
  if (typeof id !== "string" || !UUID.test(id)) return { error: "That user could not be found." } as const;
  const db = createAdminClient();
  if (!db) return { error: NO_SECRET } as const;
  // Read through the admin's own session: admin_users checks is_admin() again.
  const target = await getAdminUser(await createClient(), id);
  if (!target) return { error: "That user could not be found." } as const;
  return { admin, db, target } as const;
}

/** A password reset ("recovery") or login ("magiclink") link, to copy and send by hand. */
export async function makeAccountLink(id: string, kind: "recovery" | "magiclink"): Promise<LinkResult> {
  if (kind !== "recovery" && kind !== "magiclink") return { ok: false, error: "Unknown link type." };
  const ctx = await context(id);
  if ("error" in ctx) return { ok: false, error: ctx.error ?? FORBIDDEN };
  const { admin, db, target } = ctx;
  if (target.role === "admin") {
    return { ok: false, error: "For safety, links can't be made for admin accounts. They can use Forgot password." };
  }
  const { data: auth } = await db.auth.admin.getUserById(target.id);
  const bannedUntil = auth?.user?.banned_until ? Date.parse(auth.user.banned_until) : NaN;
  if (target.suspendedAt || (Number.isFinite(bannedUntil) && bannedUntil > Date.now())) {
    return { ok: false, error: "This account is disabled. Enable it first." };
  }
  if (!target.email) return { ok: false, error: "This account has no email address." };

  const origin = await linkOrigin();
  const { data, error } = await db.auth.admin.generateLink({
    type: kind,
    email: target.email,
    options: { redirectTo: `${origin}/auth/callback${kind === "recovery" ? "?next=/reset-password" : ""}` },
  });
  const hashed = data?.properties?.hashed_token;
  if (error || !hashed) {
    console.error("[admin] generate link failed", { code: error?.code, message: error?.message });
    return { ok: false, error: "The link could not be made. Please try again." };
  }
  await logAccountHelp(db, {
    adminId: admin.id,
    adminLabel: adminLabel(admin),
    userId: target.id,
    userEmail: target.email,
    action: kind === "recovery" ? "reset_link" : "login_link",
  });
  revalidatePath("/admin/users");
  return { ok: true, link: accountLink(origin, hashed, kind) };
}

/** Marks the account's email as confirmed. */
export async function confirmUserEmail(id: string): Promise<ActionResult> {
  const ctx = await context(id);
  if ("error" in ctx) return { ok: false, error: ctx.error ?? FORBIDDEN };
  const { admin, db, target } = ctx;
  const { data: current } = await db.auth.admin.getUserById(target.id);
  if (current?.user?.email_confirmed_at) return { ok: true, message: "This email is already confirmed." };
  const { error } = await db.auth.admin.updateUserById(target.id, { email_confirm: true });
  if (error) {
    console.error("[admin] confirm email failed", { code: error.code, message: error.message });
    return { ok: false, error: "Could not confirm the email. Please try again." };
  }
  await logAccountHelp(db, {
    adminId: admin.id,
    adminLabel: adminLabel(admin),
    userId: target.id,
    userEmail: target.email,
    action: "confirm_email",
  });
  revalidatePath("/admin/users");
  revalidatePath(adminRoutes.user(target.id));
  refresh();
  return { ok: true, message: "Email confirmed. They can log in now." };
}
