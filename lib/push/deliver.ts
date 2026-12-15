import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { CONTACT_EMAIL } from "@/lib/legal";

import { isPushServiceEndpoint, prefsOf, PUSH_BATCH, PUSH_MAX_AGE_MINUTES, PUSH_SWITCHES, PUSH_TTL_SECONDS, PUSH_TYPE_SWITCH } from "./settings";
import { sendPush, type VapidKeys } from "./webpush";

type Db = SupabaseClient;

export const MISSING_VAPID_MESSAGE =
  "Push notifications are not set up on this site yet (NEXT_PUBLIC_VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY).";

/** The VAPID keys, or null when they aren't set (push is then off; the bell still works). */
export function vapidKeys(): VapidKeys | null {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  if (!publicKey || !privateKey) return null;
  return { publicKey, privateKey, subject: process.env.VAPID_SUBJECT?.trim() || `mailto:${CONTACT_EMAIL}` };
}

type NotificationRow = { id: string; user_id: string; type: string; title: string; body: string | null; link: string | null };
type SubscriptionRow = { id: string; user_id: string; endpoint: string; p256dh: string; auth: string };

/**
 * Pushes notifications that haven't been pushed yet (each is claimed first,
 * so two runs never push the same one). The notification row is already in
 * the bell list; the push only tells the student's devices about it, if
 * they turned that kind on. Run it after anything that adds notifications
 * (with after(), so the user never waits for it) and from the cron jobs.
 */
export async function deliverPush(admin: Db): Promise<{ sent: number; skipped: number }> {
  const keys = vapidKeys();
  if (!keys) return { sent: 0, skipped: 0 };
  const since = new Date(Date.now() - PUSH_MAX_AGE_MINUTES * 60_000).toISOString();
  const { data: waiting } = await admin
    .from("notifications")
    .select("id")
    .is("pushed_at", null)
    .in("type", Object.keys(PUSH_TYPE_SWITCH))
    .gte("created_at", since)
    .order("created_at")
    .limit(PUSH_BATCH);
  const ids = ((waiting ?? []) as { id: string }[]).map((r) => r.id);
  if (ids.length === 0) return { sent: 0, skipped: 0 };
  const { data: claimed, error } = await admin
    .from("notifications")
    .update({ pushed_at: new Date().toISOString() })
    .in("id", ids)
    .is("pushed_at", null)
    .select("id, user_id, type, title, body, link");
  if (error) throw new Error(`Could not claim notifications: ${error.message}`);
  const rows = (claimed ?? []) as NotificationRow[];
  if (rows.length === 0) return { sent: 0, skipped: 0 };

  const userIds = [...new Set(rows.map((r) => r.user_id))];
  const [{ data: profiles }, { data: subs }] = await Promise.all([
    admin.from("profiles").select(["id", ...PUSH_SWITCHES.map((s) => s.column)].join(", ")).in("id", userIds),
    admin.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth").in("user_id", userIds),
  ]);
  const prefs = new Map(((profiles ?? []) as unknown as Record<string, unknown>[]).map((p) => [p.id as string, prefsOf(p)]));
  const byUser = new Map<string, SubscriptionRow[]>();
  // Never call an endpoint that isn't a browser push service (rows saved before the check).
  for (const s of ((subs ?? []) as SubscriptionRow[]).filter((r) => isPushServiceEndpoint(r.endpoint))) byUser.set(s.user_id, [...(byUser.get(s.user_id) ?? []), s]);

  let sent = 0;
  let skipped = 0;
  const gone: string[] = [];
  const used: string[] = [];
  await Promise.all(
    rows.map(async (n) => {
      const kind = PUSH_TYPE_SWITCH[n.type];
      const targets = byUser.get(n.user_id) ?? [];
      if (!kind || !prefs.get(n.user_id)?.[kind] || targets.length === 0) {
        skipped++;
        return;
      }
      const payload = { title: n.title, body: n.body ?? "", url: n.link ?? "/notifications", tag: `${n.type}:${n.id}` };
      for (const t of targets) {
        try {
          const result = await sendPush(t, payload, keys, PUSH_TTL_SECONDS[kind]);
          if (result.ok) {
            sent++;
            used.push(t.id);
          } else if (result.gone) gone.push(t.id);
          else console.error("[push] refused", { status: result.status });
        } catch (error) {
          console.error("[push] send failed", { error: error instanceof Error ? error.message : String(error) });
        }
      }
    }),
  );
  if (gone.length) await admin.from("push_subscriptions").delete().in("id", gone);
  if (used.length) await admin.from("push_subscriptions").update({ last_used_at: new Date().toISOString() }).in("id", [...new Set(used)]);
  return { sent, skipped };
}
