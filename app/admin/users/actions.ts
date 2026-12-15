"use server";

import { refresh, revalidatePath } from "next/cache";

import { adminLabel, logAccountHelp } from "@/lib/admin/account-help";
import { getAdmin } from "@/lib/admin/auth";
import { getAdminUser, UUID } from "@/lib/admin/data";
import { adminRoutes } from "@/lib/admin/routes";
import { ROLES, type Role } from "@/lib/auth/profile-types";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/*
 * Users (admins only). Role changes and suspensions go through definer
 * functions that check again that the caller is an admin, that an admin
 * keeps their own admin role, and that admins are never suspended. Both
 * are logged in admin_activity by a trigger. Suspension also bans the
 * account in Supabase Auth, which needs the secret key (server only).
 */

export type UserActionResult = { ok: true } | { ok: false; error: string };

const ONLY_ADMINS = "Only admins can do that.";
/** Effectively "until unsuspended" (about 100 years). */
const BAN_DURATION = "876000h";

function revalidateUser(id: string) {
  revalidatePath(adminRoutes.home);
  revalidatePath("/admin/users");
  revalidatePath(adminRoutes.user(id));
  revalidatePath("/admin/activity");
}

function dbError(message: string | undefined): string {
  if (message?.includes("own_admin_role")) return "You cannot remove your own admin role.";
  if (message?.includes("own_account")) return "You cannot suspend yourself.";
  if (message?.includes("target_admin")) return "Admins cannot be suspended. Change their role first.";
  if (message?.includes("bad_reason")) return "Please give a reason (3 to 500 characters).";
  if (message?.includes("not_admin")) return ONLY_ADMINS;
  return "Could not save. Please try again.";
}

export async function setUserRole(id: string, role: Role): Promise<UserActionResult> {
  if (!getSupabaseEnv()) return { ok: false, error: "Supabase is not set up." };
  const admin = await getAdmin();
  if (!admin) return { ok: false, error: ONLY_ADMINS };
  if (!UUID.test(id) || !ROLES.includes(role)) return { ok: false, error: "Please choose a role." };
  if (id === admin.id && role !== "admin") {
    return { ok: false, error: "You cannot remove your own admin role." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_role", { p_user: id, p_role: role });
  if (error) {
    console.error("[admin] set role failed", { code: error.code, message: error.message });
    return { ok: false, error: dbError(error.message) };
  }
  revalidateUser(id);
  refresh();
  return { ok: true };
}

export async function suspendUser(id: string, reason: string): Promise<UserActionResult> {
  if (!getSupabaseEnv()) return { ok: false, error: "Supabase is not set up." };
  const admin = await getAdmin();
  if (!admin) return { ok: false, error: ONLY_ADMINS };
  const text = typeof reason === "string" ? reason.trim() : "";
  if (!UUID.test(id)) return { ok: false, error: "That user could not be found." };
  if (text.length < 3 || text.length > 500) {
    return { ok: false, error: "Please give a reason (3 to 500 characters)." };
  }
  if (id === admin.id) return { ok: false, error: "You cannot suspend yourself." };

  const supabase = await createClient();
  const target = await getAdminUser(supabase, id);
  if (!target) return { ok: false, error: "That user could not be found." };
  if (target.role === "admin") {
    return { ok: false, error: "Admins cannot be suspended. Change their role first." };
  }

  const authAdmin = createAdminClient();
  if (!authAdmin) {
    return {
      ok: false,
      error: "Suspending needs SUPABASE_SECRET_KEY on the server (see .env.example).",
    };
  }
  // 1. Ban in Supabase Auth: no new logins or token refreshes.
  const ban = await authAdmin.auth.admin.updateUserById(id, { ban_duration: BAN_DURATION });
  if (ban.error) {
    console.error("[admin] ban failed", { code: ban.error.code, message: ban.error.message });
    return { ok: false, error: "Could not suspend the account. Please try again." };
  }
  // 2. Mark the profile (checked again in the database, and logged). The
  // app signs the user out on their next request (getCurrentUser()).
  const { error } = await supabase.rpc("admin_set_suspension", { p_user: id, p_reason: text });
  if (error) {
    console.error("[admin] suspend failed", { code: error.code, message: error.message });
    await authAdmin.auth.admin.updateUserById(id, { ban_duration: "none" });
    return { ok: false, error: dbError(error.message) };
  }
  await logAccountHelp(authAdmin, { adminId: admin.id, adminLabel: adminLabel(admin), userId: id, userEmail: target.email, action: "disable" });
  revalidateUser(id);
  refresh();
  return { ok: true };
}

export async function unsuspendUser(id: string): Promise<UserActionResult> {
  if (!getSupabaseEnv()) return { ok: false, error: "Supabase is not set up." };
  const admin = await getAdmin();
  if (!admin) return { ok: false, error: ONLY_ADMINS };
  if (!UUID.test(id)) return { ok: false, error: "That user could not be found." };

  const authAdmin = createAdminClient();
  if (!authAdmin) {
    return {
      ok: false,
      error: "Unsuspending needs SUPABASE_SECRET_KEY on the server (see .env.example).",
    };
  }
  const unban = await authAdmin.auth.admin.updateUserById(id, { ban_duration: "none" });
  if (unban.error) {
    console.error("[admin] unban failed", { code: unban.error.code, message: unban.error.message });
    return { ok: false, error: "Could not unsuspend the account. Please try again." };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_suspension", { p_user: id, p_reason: null });
  if (error) {
    console.error("[admin] unsuspend failed", { code: error.code, message: error.message });
    return { ok: false, error: dbError(error.message) };
  }
  const target = await getAdminUser(supabase, id);
  await logAccountHelp(authAdmin, { adminId: admin.id, adminLabel: adminLabel(admin), userId: id, userEmail: target?.email ?? "", action: "enable" });
  revalidateUser(id);
  refresh();
  return { ok: true };
}
