import "server-only";

import { connection } from "next/server";

import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export const ROLES = ["student", "reviewer", "admin"] as const;
export type Role = (typeof ROLES)[number];

export type CurrentUser = {
  id: string;
  email: string;
  displayName: string;
  role: Role;
  /** False when the profile row is missing (for example, the migration has not been run). */
  hasProfile: boolean;
};

/**
 * Returns the signed-in user with their profile, or null when signed out or
 * when Supabase is not configured.
 *
 * Reads cookies, so call it from a component inside <Suspense> (or from a
 * Server Function / Route Handler). The role always comes from the profiles
 * table, never from user metadata, because users can edit their metadata.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  // Always run per request, even when Supabase is not configured.
  await connection();

  if (!getSupabaseEnv()) {
    return null;
  }

  const supabase = await createClient();
  // getClaims() verifies the login token; never trust getSession() on the server.
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data) {
    return null;
  }

  const claims = data.claims;
  const id = claims.sub;
  const email = typeof claims.email === "string" ? claims.email : "";

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, role")
    .eq("id", id)
    .maybeSingle();

  const metadataName =
    typeof claims.user_metadata?.display_name === "string"
      ? claims.user_metadata.display_name
      : "";

  return {
    id,
    email,
    displayName:
      profile?.display_name || metadataName || email.split("@")[0] || "there",
    role: isRole(profile?.role) ? profile.role : "student",
    hasProfile: Boolean(profile),
  };
}

function isRole(value: unknown): value is Role {
  return ROLES.includes(value as Role);
}
