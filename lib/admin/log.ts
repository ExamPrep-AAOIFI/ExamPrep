import "server-only";

import type { createAdminClient } from "@/lib/supabase/admin";

import type { ActivityAction } from "./activity";

type AdminDb = NonNullable<ReturnType<typeof createAdminClient>>;

/**
 * Adds a row to the activity log from the server (for actions that don't
 * go through a database trigger: content edits, exports, publishing).
 * Call only after checking the actor's role. Never throws.
 */
export async function logActivity(
  db: AdminDb,
  entry: {
    actorId: string | null;
    action: ActivityAction;
    targetType: string;
    targetId: string;
    targetLabel: string;
    details?: Record<string, unknown>;
  },
): Promise<void> {
  const { error } = await db.from("admin_activity").insert({
    actor_id: entry.actorId,
    action: entry.action,
    target_type: entry.targetType,
    target_id: entry.targetId.slice(0, 120),
    target_label: entry.targetLabel.slice(0, 300),
    details: entry.details ?? {},
  });
  if (error) console.error("[admin] activity log failed", { code: error.code, message: error.message });
}
