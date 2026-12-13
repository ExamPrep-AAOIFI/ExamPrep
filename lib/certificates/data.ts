import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { CERTIFICATE_ID_PATTERN } from "./settings";

export type Certificate = {
  id: string;
  name: string;
  course: string;
  standards: string[];
  completedOn: string;
  issuedAt: string;
  revokedAt: string | null;
};

/** The student's own certificate (their own client, through RLS), or null. */
export async function getMyCertificate(db: SupabaseClient, userId: string): Promise<Certificate | null> {
  const { data, error } = await db
    .from("certificates")
    .select("id, name, course, standards, completed_on, issued_at, revoked_at")
    .eq("user_id", userId)
    .maybeSingle();
  if (error || !data) return null;
  return {
    id: data.id,
    name: data.name,
    course: data.course,
    standards: data.standards ?? [],
    completedOn: data.completed_on,
    issuedAt: data.issued_at,
    revokedAt: data.revoked_at,
  };
}

export type Verification = { found: false } | { found: true; valid: boolean; name: string; completedOn: string };

/** The public check: valid or not, name and date only. */
export async function verifyCertificate(db: SupabaseClient, id: string): Promise<Verification> {
  const clean = id.trim().toUpperCase();
  if (!CERTIFICATE_ID_PATTERN.test(clean)) return { found: false };
  const { data, error } = await db.rpc("verify_certificate", { p_id: clean });
  if (error) throw new Error(`Could not check the certificate: ${error.message}`);
  const row = (data ?? [])[0] as { valid: boolean; name: string; completed_on: string } | undefined;
  return row ? { found: true, valid: row.valid, name: row.name, completedOn: row.completed_on } : { found: false };
}

export type AdminCertificate = {
  id: string;
  userId: string;
  name: string;
  username: string | null;
  completedOn: string;
  issuedAt: string;
  revokedAt: string | null;
  revokedReason: string | null;
};

export async function adminCertificates(db: SupabaseClient): Promise<AdminCertificate[]> {
  const { data, error } = await db.rpc("admin_certificates");
  if (error) throw new Error(`Could not list certificates: ${error.message}`);
  return ((data ?? []) as Record<string, string | null>[]).map((r) => ({
    id: r.id!,
    userId: r.user_id!,
    name: r.name!,
    username: r.username,
    completedOn: r.completed_on!,
    issuedAt: r.issued_at!,
    revokedAt: r.revoked_at,
    revokedReason: r.revoked_reason,
  }));
}
