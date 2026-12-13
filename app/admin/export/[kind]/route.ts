import { getAdmin } from "@/lib/admin/auth";
import { toCsv } from "@/lib/admin/csv";
import { listUsers } from "@/lib/admin/data";
import { logActivity } from "@/lib/admin/log";
import { REPORT_COLUMNS, toAdminReport } from "@/lib/admin/reports";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/*
 * CSV exports for admins: /admin/export/users, /reports, /quiz-results.
 * Data comes through the admin-only database functions with the admin's
 * own session; every export is logged in the activity log (so it needs the
 * secret key too). Cells are protected against spreadsheet formulas.
 */

const KINDS = ["users", "reports", "quiz-results"] as const;
type Kind = (typeof KINDS)[number];

type Client = Awaited<ReturnType<typeof createClient>>;

const PAGE = 1000;

async function usersCsv(db: Client) {
  const rows: unknown[][] = [];
  for (let page = 1; page <= 100; page++) {
    const { users, error } = await listUsers(db, "", page, PAGE);
    if (error) throw new Error("users");
    for (const u of users) {
      rows.push([
        u.email,
        u.username ?? "",
        u.role,
        u.suspendedAt ? "suspended" : "active",
        u.createdAt,
        u.lastActive ?? u.lastSignInAt ?? "",
        u.lessonsPassed,
      ]);
    }
    if (users.length < PAGE) break;
  }
  return { rows: rows.length, csv: toCsv(["email", "username", "role", "status", "signed_up", "last_active", "lessons_passed"], rows) };
}

async function reportsCsv(db: Client) {
  const rows: unknown[][] = [];
  const reports = [];
  for (let from = 0; from < 100_000; from += PAGE) {
    const { data, error } = await db
      .from("reports")
      .select(REPORT_COLUMNS)
      .order("created_at", { ascending: false })
      .range(from, from + PAGE - 1);
    if (error) throw new Error("reports");
    reports.push(...(data ?? []).map((r) => toAdminReport(r as Record<string, unknown>)));
    if ((data ?? []).length < PAGE) break;
  }
  const ids = [...new Set(reports.flatMap((r) => [r.userId, r.assignedTo ?? ""]).filter(Boolean))];
  const names = new Map<string, string>();
  for (let i = 0; i < ids.length; i += 500) {
    const { data } = await db.rpc("staff_profiles", { p_ids: ids.slice(i, i + 500) });
    for (const p of (data ?? []) as Record<string, unknown>[]) names.set(String(p.id), String(p.username ?? ""));
  }
  for (const r of reports) {
    rows.push([
      r.id,
      r.createdAt,
      r.status,
      r.type,
      r.locationLabel,
      r.cardTitle ?? r.cardKey ?? r.termId ?? r.questionId ?? r.keyPoint ?? "",
      r.message,
      names.get(r.userId) ?? "",
      r.assignedTo ? (names.get(r.assignedTo) ?? "") : "",
      r.adminNote ?? "",
      r.buildId ?? "",
      r.updatedAt,
    ]);
  }
  return {
    rows: rows.length,
    csv: toCsv(
      ["id", "sent", "status", "type", "location", "part", "message", "reporter", "assigned_to", "admin_note", "build", "updated"],
      rows,
    ),
  };
}

async function quizResultsCsv(db: Client) {
  const { data, error } = await db.rpc("admin_quiz_results", { p_days: 3650, p_limit: 100000 });
  if (error) throw new Error("quiz-results");
  const rows = ((data ?? []) as Record<string, unknown>[]).map((r) => [
    r.email ?? "",
    r.username ?? "",
    r.standard,
    r.lesson,
    r.score == null ? "" : Math.round(Number(r.score) * 100),
    r.passed ? "yes" : "no",
    r.submitted_at,
  ]);
  return { rows: rows.length, csv: toCsv(["email", "username", "standard", "lesson", "score_percent", "passed", "date"], rows) };
}

export async function GET(_request: Request, { params }: RouteContext<"/admin/export/[kind]">) {
  const { kind: raw } = await params;
  const kind = KINDS.find((k) => k === raw) as Kind | undefined;
  if (!kind) return new Response("Not found", { status: 404 });

  const admin = await getAdmin();
  if (!admin) return new Response("Not found", { status: 404 });
  if (!getSupabaseEnv()) return new Response("Supabase is not set up.", { status: 503 });
  const logDb = createAdminClient();
  if (!logDb) {
    return new Response("Exports need SUPABASE_SECRET_KEY on the server (every export is logged).", { status: 503 });
  }

  const db = await createClient();
  let result: { csv: string; rows: number };
  try {
    result = kind === "users" ? await usersCsv(db) : kind === "reports" ? await reportsCsv(db) : await quizResultsCsv(db);
  } catch (e) {
    console.error("[admin] export failed", { kind, message: (e as Error).message });
    return new Response("The export failed. Has the insights migration been run?", { status: 500 });
  }
  await logActivity(logDb, {
    actorId: admin.id,
    action: "export",
    targetType: "export",
    targetId: kind,
    targetLabel: `${kind} CSV`,
    details: { rows: result.rows },
  });

  const date = new Date().toISOString().slice(0, 10);
  return new Response(result.csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="studyhub-${kind}-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
