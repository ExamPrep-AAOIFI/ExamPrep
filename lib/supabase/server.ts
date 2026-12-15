import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { getSupabaseEnv, MISSING_ENV_MESSAGE } from "./env";

/**
 * Supabase client for Server Components, Server Functions and Route Handlers.
 *
 * Create a new client for every request: never store it in a global variable.
 */
export async function createClient() {
  const env = getSupabaseEnv();
  if (!env) {
    throw new Error(MISSING_ENV_MESSAGE);
  }

  const cookieStore = await cookies();

  return createServerClient(env.url, env.publishableKey, {
    // Secure on Vercel (always https); left off for http://localhost.
    cookieOptions: { secure: process.env.VERCEL === "1" },
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Server Components cannot set cookies. This is safe to ignore
          // because the proxy (proxy.ts) refreshes the session cookies.
        }
      },
    },
  });
}
