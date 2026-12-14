import { connection } from "next/server";

import { isCronRequest } from "@/lib/cron/auth";
import { runStudyReminder } from "@/lib/push/reminders";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * GET /api/cron/study-reminder: run once in every hour by Vercel Cron (vercel.json has one daily job per UTC hour).
 * Protected by CRON_SECRET; 401 without it.
 */
export async function GET(request: Request) {
  await connection();
  const noStore = { "Cache-Control": "no-store, max-age=0" };
  if (!isCronRequest(request)) return Response.json({ ok: false }, { status: 401, headers: noStore });
  const db = createAdminClient();
  if (!db) return Response.json({ ok: false, reason: "Supabase is not configured." }, { status: 503, headers: noStore });
  try {
    const result = await runStudyReminder(db);
    return Response.json({ ok: true, ...result }, { headers: noStore });
  } catch (error) {
    console.error("[cron] study-reminder failed", { error });
    return Response.json({ ok: false }, { status: 500, headers: noStore });
  }
}
