"use server";

import { refresh, revalidatePath } from "next/cache";

import { getAdmin } from "@/lib/admin/auth";
import { adminRoutes } from "@/lib/admin/routes";
import { certificateRoutes } from "@/lib/certificates/routes";
import { CERTIFICATE_ID_PATTERN, REVOKE_REASON_MAX } from "@/lib/certificates/settings";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/*
 * Admin → Certificates (admins only). Both changes go through definer
 * functions with the admin's own session; they check is_admin() again and
 * log the change in admin_activity.
 */

function revalidateCertificates(id?: string) {
  revalidatePath(adminRoutes.certificates);
  revalidatePath("/admin/activity");
  revalidatePath(certificateRoutes.mine);
  if (id) revalidatePath(certificateRoutes.verify(id));
}

/** "Certificates enabled". Returns an error message, or null. */
export async function setCertificatesEnabled(enabled: boolean): Promise<string | null> {
  if (!getSupabaseEnv()) return "Supabase is not set up.";
  if (!(await getAdmin())) return "Only admins can change this.";
  const { error } = await (await createClient()).rpc("admin_set_certificates_enabled", { p_enabled: enabled === true });
  if (error) {
    console.error("[admin] certificates setting failed", { code: error.code, message: error.message });
    return "The setting could not be saved. Please try again.";
  }
  revalidateCertificates();
  refresh();
  return null;
}

export async function revokeCertificate(id: string, reason: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!getSupabaseEnv()) return { ok: false, error: "Supabase is not set up." };
  if (!(await getAdmin())) return { ok: false, error: "Only admins can revoke certificates." };
  if (!CERTIFICATE_ID_PATTERN.test(id)) return { ok: false, error: "That certificate ID isn't valid." };
  const text = String(reason ?? "").trim();
  if (text.length < 3 || text.length > REVOKE_REASON_MAX) {
    return { ok: false, error: `Please give a reason (3 to ${REVOKE_REASON_MAX} characters).` };
  }
  const { error } = await (await createClient()).rpc("admin_revoke_certificate", { p_id: id, p_reason: text });
  if (error) {
    console.error("[admin] revoke failed", { code: error.code, message: error.message });
    return { ok: false, error: error.code === "P0002" ? "It was already revoked." : "It could not be revoked. Please try again." };
  }
  revalidateCertificates(id);
  refresh();
  return { ok: true };
}
