/*
 * Reading the signed-in user's profile row for getCurrentUser()
 * (lib/auth/profile.ts). Kept apart so it can be unit tested.
 */

/** The part of the Supabase client this needs. */
export type ProfileClient = {
  from(table: "profiles"): {
    select(columns: string): {
      eq(column: string, value: string): {
        maybeSingle(): PromiseLike<{ data: unknown; error: { code?: string; message?: string } | null }>;
      };
    };
  };
};

/** Postgres / PostgREST codes for "the profiles table does not exist yet". */
const NO_TABLE_CODES = new Set(["42P01", "PGRST205"]);

/**
 * Reads the signed-in user's profile row ("*" so this still works before
 * newer profile columns exist). A failed read is tried once more, then
 * thrown: falling back to "no profile" would make an admin a student for one
 * page (admin pages answer 404 to students) and switch a CPSS student to the
 * reading mode. The error page offers "Try again" instead.
 */
export async function readProfile(
  supabase: ProfileClient,
  id: string,
): Promise<Record<string, unknown> | null> {
  let lastError: { code?: string; message?: string } | null = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const { data, error } = await supabase.from("profiles").select("*").eq("id", id).maybeSingle();
    if (!error) return data as Record<string, unknown> | null;
    if (error.code && NO_TABLE_CODES.has(error.code)) return null;
    lastError = error;
  }
  console.error("[profile] read failed", { code: lastError?.code, message: lastError?.message });
  throw new Error("Couldn't read your profile. Please try again.");
}
