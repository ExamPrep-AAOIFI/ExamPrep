/**
 * Reads the public Supabase settings.
 *
 * Both values are safe to expose to the browser (the publishable key only
 * grants what Row Level Security allows). They are referenced with their full
 * names so Next.js can inline them into client bundles at build time.
 *
 * Returns null when either value is missing, so callers can show a helpful
 * message instead of crashing.
 */
export function getSupabaseEnv(): { url: string; publishableKey: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !publishableKey) {
    return null;
  }

  return { url, publishableKey };
}

export const MISSING_ENV_MESSAGE =
  "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (see .env.example).";
