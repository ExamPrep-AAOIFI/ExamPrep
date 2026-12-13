import "server-only";

import { getAnyStandard } from "@/lib/content/load";
import { hasSupabaseAdmin } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";

import { UUID } from "./data";
import { hasGithubToken, MISSING_TOKEN_MESSAGE } from "./github";
import { REPORT_COLUMNS, toAdminReport } from "./reports";

/*
 * What every editor page needs besides the content itself: whether
 * submitting is possible here, and the open reports on this standard that
 * the edit can be linked to (marked Fixed when it is merged).
 */

export type EditorContext = {
  blocked: string | null;
  reports: { id: string; label: string; message: string }[];
  initialReportIds: string[];
};

export async function editorContext(
  standard: string,
  reportParam: string | string[] | undefined,
): Promise<EditorContext> {
  const blocked = !hasGithubToken()
    ? MISSING_TOKEN_MESSAGE
    : !hasSupabaseAdmin()
      ? "Submitting edits isn't set up yet: the server needs SUPABASE_SECRET_KEY (see .env.example)."
      : null;

  let reports: EditorContext["reports"] = [];
  if (getSupabaseEnv()) {
    const db = await createClient();
    const { data } = await db
      .from("reports")
      .select(REPORT_COLUMNS)
      .eq("standard", standard)
      .in("status", ["new", "checking"])
      .order("created_at", { ascending: false })
      .limit(30);
    reports = (data ?? []).map((row) => {
      const r = toAdminReport(row as Record<string, unknown>);
      const where = r.questionId ?? r.termId ?? r.keyPoint ?? r.cardTitle ?? r.cardKey ?? "";
      return { id: r.id, label: `${r.locationLabel}${where ? ` · ${where}` : ""}`, message: r.message };
    });
  }
  const wanted = typeof reportParam === "string" && UUID.test(reportParam) ? reportParam : null;
  return {
    blocked,
    reports,
    initialReportIds: wanted && reports.some((r) => r.id === wanted) ? [wanted] : [],
  };
}

/** "SS 1" for a slug. */
export function standardLabel(slug: string): string {
  return getAnyStandard(slug)?.label ?? slug;
}
