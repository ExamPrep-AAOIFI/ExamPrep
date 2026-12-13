import { connection } from "next/server";

import { writeAppStatus } from "@/lib/app-status";
import { isCronRequest } from "@/lib/cron/auth";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * GET /api/cron/keepalive: called once a day by Vercel Cron (vercel.json)
 * so the Supabase project never pauses for inactivity. Runs one tiny read.
 * Protected by CRON_SECRET; 401 without it.
 */
export async function GET(request: Request) {
  await connection();
  const noStore = { "Cache-Control": "no-store, max-age=0" };
  if (!isCronRequest(request)) {
    return Response.json({ ok: false }, { status: 401, headers: noStore });
  }

  const db = createAdminClient();
  if (!db) {
    return Response.json(
      { ok: false, reason: "Supabase is not configured (URL and SUPABASE_SECRET_KEY)." },
      { status: 503, headers: noStore },
    );
  }

  // One row id, no data: the smallest real query.
  const { error } = await db.from("profiles").select("id").limit(1);
  if (error) {
    console.error("[keepalive] query failed", { code: error.code, message: error.message });
    return Response.json({ ok: false, reason: "The query failed." }, { status: 500, headers: noStore });
  }
  const at = new Date().toISOString();
  await writeAppStatus("keepalive", { at });
  return Response.json({ ok: true, at }, { headers: noStore });
}
