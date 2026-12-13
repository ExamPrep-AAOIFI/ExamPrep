import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

/*
 * Reads and writes public.app_status (migration 20261222000000): small facts
 * the server keeps about itself. Uses the admin client; the table has no
 * policies, so nobody can read it with their own session. Never throws.
 */

export type AppStatusKey = "keepalive" | "github_token";

export async function readAppStatus<T>(key: AppStatusKey): Promise<{ value: T; updatedAt: string } | null> {
  const db = createAdminClient();
  if (!db) return null;
  const { data, error } = await db.from("app_status").select("value, updated_at").eq("key", key).maybeSingle();
  if (error) {
    // 42P01: the migration hasn't been run yet.
    if (error.code !== "42P01" && error.code !== "PGRST205") {
      console.error("[app-status] read failed", { key, code: error.code, message: error.message });
    }
    return null;
  }
  return data ? { value: data.value as T, updatedAt: String(data.updated_at) } : null;
}

export async function writeAppStatus(key: AppStatusKey, value: unknown): Promise<void> {
  const db = createAdminClient();
  if (!db) return;
  const { error } = await db
    .from("app_status")
    .upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) console.error("[app-status] write failed", { key, code: error.code, message: error.message });
}
