import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { randomInt } from "node:crypto";

import { getStandards } from "@/lib/content/load";
import { todayIn } from "@/lib/profile/dates";

import {
  CERTIFICATE_COURSE,
  CERTIFICATE_ID_ALPHABET,
  CERTIFICATE_ID_GROUPS,
  CERTIFICATE_ID_PREFIX,
} from "./settings";

/*
 * Issuing the completion certificate. Only for completing every standard
 * (each published standard's test passed), only while an admin has turned
 * certificates on, and at most one per student (a revoked certificate is
 * not reissued). Runs on the server with the admin client, after grading.
 */

export function newCertificateId(): string {
  const group = (n: number) =>
    Array.from({ length: n }, () => CERTIFICATE_ID_ALPHABET[randomInt(CERTIFICATE_ID_ALPHABET.length)]).join("");
  return [CERTIFICATE_ID_PREFIX, ...CERTIFICATE_ID_GROUPS.map(group)].join("-");
}

export async function certificatesEnabled(db: SupabaseClient): Promise<boolean> {
  const { data, error } = await db.from("certificate_settings").select("enabled").maybeSingle();
  if (error) return false;
  return data?.enabled === true;
}

/** Issues the certificate if earned; returns its id (also when it already existed), or null. */
export async function issueCertificateIfEligible(db: SupabaseClient, userId: string): Promise<string | null> {
  const standards = getStandards().map((s) => s.slug);
  if (standards.length === 0) return null;

  const { data: existing } = await db.from("certificates").select("id").eq("user_id", userId).maybeSingle();
  if (existing) return existing.id as string;
  if (!(await certificatesEnabled(db))) return null;

  const { data: completions, error } = await db
    .from("standard_completions")
    .select("standard, completed_at")
    .eq("user_id", userId);
  if (error) return null;
  const done = new Map((completions ?? []).map((c) => [c.standard as string, c.completed_at as string]));
  if (!standards.every((s) => done.has(s))) return null;

  const { data: profile } = await db
    .from("profiles")
    .select("display_name, username, time_zone")
    .eq("id", userId)
    .maybeSingle();
  const name = (profile?.display_name?.trim() || profile?.username || "StudyHub student").slice(0, 120);
  const last = standards.map((s) => done.get(s)!).sort().at(-1)!;
  const completedOn = todayIn(profile?.time_zone, new Date(last));

  // Ids are random; try again on the (very unlikely) clash.
  for (let i = 0; i < 5; i++) {
    const id = newCertificateId();
    const { error: insertError } = await db.from("certificates").insert({
      id,
      user_id: userId,
      name,
      course: CERTIFICATE_COURSE,
      standards,
      completed_on: completedOn,
    });
    if (!insertError) return id;
    if (insertError.code === "23505") {
      // Unique user_id: issued by a parallel request.
      const { data: again } = await db.from("certificates").select("id").eq("user_id", userId).maybeSingle();
      if (again) return again.id as string;
      continue;
    }
    console.error("[certificates] issue failed", { code: insertError.code, message: insertError.message });
    return null;
  }
  return null;
}
