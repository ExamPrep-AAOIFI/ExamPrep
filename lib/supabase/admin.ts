import "server-only";

// The one place that imports createClient from supabase-js directly: the
// admin client has no user session, so the @supabase/ssr helpers don't fit.
import { createClient } from "@supabase/supabase-js";

import { getSupabaseEnv } from "./env";

/*
 * Supabase client with the SECRET key, for server code that writes rows
 * users may not write themselves (quiz attempts and lesson progress). It
 * bypasses row-level security, so:
 *
 * - only import it from server code (the "server-only" import enforces it);
 * - always check who the user is first (getCurrentUser()) and scope every
 *   query to that user's id;
 * - never give the key a NEXT_PUBLIC_ prefix.
 */

export const MISSING_SECRET_MESSAGE =
  "Lesson quizzes are not set up yet: the server needs SUPABASE_SECRET_KEY (see .env.example).";

/** True when the URL and the secret key are both set. */
export function hasSupabaseAdmin(): boolean {
  return Boolean(getSupabaseEnv() && process.env.SUPABASE_SECRET_KEY);
}

/** A new admin client, or null when not configured. Create one per request. */
export function createAdminClient() {
  const env = getSupabaseEnv();
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!env || !secretKey) return null;

  return createClient(env.url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
