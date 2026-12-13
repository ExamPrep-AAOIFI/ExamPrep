"use server";

import { refresh, revalidatePath } from "next/cache";

import { getAdmin, getStaff, NOT_ALLOWED } from "@/lib/admin/auth";
import { UUID } from "@/lib/admin/data";
import { adminRoutes } from "@/lib/admin/routes";
import { REPORT_STATUSES, type ReportStatus } from "@/lib/reports";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/*
 * Report actions. Each one checks the role (from profiles) and writes with
 * the user's own session: the reports policies and triggers check again
 * (staff change status and note; only admins assign). Status changes to
 * Fixed or Rejected notify the student (database trigger); assignments
 * notify the assignee. Every change is logged in admin_activity.
 */

export type ActionState = { error?: string; saved?: boolean };

const NOTE_MAX = 2000;

function revalidateReports(id: string) {
  revalidatePath(adminRoutes.home);
  revalidatePath("/admin/reports");
  revalidatePath(adminRoutes.report(id));
  // The student's own list shows the new status and note.
  revalidatePath("/profile");
}

export async function updateReportStatus(_prev: ActionState, formData: FormData): Promise<ActionState> {
  if (!getSupabaseEnv()) return { error: "Supabase is not set up." };
  const user = await getStaff();
  if (!user) return { error: NOT_ALLOWED };

  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "") as ReportStatus;
  const note = String(formData.get("note") ?? "").trim();
  if (!UUID.test(id)) return { error: "That report could not be found." };
  if (!REPORT_STATUSES.includes(status)) return { error: "Please choose a status." };
  if (note.length > NOTE_MAX) return { error: `Please keep the note under ${NOTE_MAX} characters.` };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reports")
    .update({ status, admin_note: note || null })
    .eq("id", id)
    .select("id");
  if (error || !data?.length) {
    console.error("[admin] report status failed", { code: error?.code, message: error?.message ?? "no row" });
    return { error: "Could not save. Please try again." };
  }
  revalidateReports(id);
  refresh();
  return { saved: true };
}

export async function assignReport(_prev: ActionState, formData: FormData): Promise<ActionState> {
  if (!getSupabaseEnv()) return { error: "Supabase is not set up." };
  const user = await getAdmin();
  if (!user) return { error: "Only admins can assign reports." };

  const id = String(formData.get("id") ?? "");
  const assignee = String(formData.get("assignee") ?? "");
  if (!UUID.test(id)) return { error: "That report could not be found." };
  if (assignee && !UUID.test(assignee)) return { error: "Please choose a reviewer or admin." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reports")
    .update({ assigned_to: assignee || null })
    .eq("id", id)
    .select("id");
  if (error || !data?.length) {
    console.error("[admin] report assign failed", { code: error?.code, message: error?.message ?? "no row" });
    if (error?.message?.includes("assignee_not_staff")) {
      return { error: "Reports can only be assigned to reviewers and admins." };
    }
    return { error: "Could not save. Please try again." };
  }
  revalidateReports(id);
  refresh();
  return { saved: true };
}
