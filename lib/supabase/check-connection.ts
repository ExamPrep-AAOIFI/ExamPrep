import "server-only";

import { getSupabaseEnv, MISSING_ENV_MESSAGE } from "./env";

export type ConnectionResult =
  | { ok: true }
  | { ok: false; message: string };

/**
 * Checks that the app can reach Supabase with the configured URL and
 * publishable key. Calls the Auth health endpoint, so no database tables are
 * needed. Messages never include the key.
 */
export async function checkSupabaseConnection(): Promise<ConnectionResult> {
  const env = getSupabaseEnv();
  if (!env) {
    return { ok: false, message: MISSING_ENV_MESSAGE };
  }

  let healthUrl: URL;
  try {
    healthUrl = new URL("/auth/v1/health", env.url);
  } catch {
    return {
      ok: false,
      message:
        "NEXT_PUBLIC_SUPABASE_URL is not a valid URL. It should look like https://your-project.supabase.co.",
    };
  }

  try {
    const response = await fetch(healthUrl, {
      headers: { apikey: env.publishableKey },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });

    if (response.ok) {
      return { ok: true };
    }

    if (response.status === 401 || response.status === 403) {
      return {
        ok: false,
        message:
          "Supabase rejected the key. Check that NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is the publishable key for this project.",
      };
    }

    return {
      ok: false,
      message: `Supabase answered with an unexpected status (HTTP ${response.status}). Check the project URL and that the project is not paused.`,
    };
  } catch (error) {
    const timedOut =
      error instanceof Error && error.name === "TimeoutError";
    return {
      ok: false,
      message: timedOut
        ? "Supabase did not answer within 5 seconds. Check the project URL and that the project is not paused."
        : "Could not reach Supabase. Check NEXT_PUBLIC_SUPABASE_URL and your network connection.",
    };
  }
}
