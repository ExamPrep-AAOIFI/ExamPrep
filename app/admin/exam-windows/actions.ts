"use server";

import { refresh, revalidatePath } from "next/cache";

import { getAdmin } from "@/lib/admin/auth";
import { logActivity } from "@/lib/admin/log";
import { adminRoutes } from "@/lib/admin/routes";
import { planRoutes } from "@/lib/plan/routes";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/*
 * Admin → Exam windows: the CPSS sittings students choose from (onboarding,
 * Profile → Goal) and the registration deadlines the reminders use. Admins
 * only (checked here, and again by the table's policy); every change is
 * logged as `exam_window`.
 */

export type WindowFormState = { error?: string; saved?: boolean };

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function read(formData: FormData) {
  const label = String(formData.get("label") ?? "").trim();
  const examDate = String(formData.get("exam_date") ?? "").trim();
  const deadline = String(formData.get("registration_deadline") ?? "").trim();
  const note = String(formData.get("note") ?? "").trim();
  if (!label || label.length > 60) return { error: "Give the window a label of up to 60 characters, such as “March 2027”." };
  if (!DATE.test(examDate)) return { error: "Choose the exam date." };
  if (deadline && !DATE.test(deadline)) return { error: "The registration deadline isn't a valid date." };
  if (deadline && deadline >= examDate) return { error: "Registration must close before the exam date." };
  if (note.length > 200) return { error: "Please keep the note under 200 characters." };
  return { values: { label, exam_date: examDate, registration_deadline: deadline || null, note: note || null } };
}

function revalidateWindows() {
  revalidatePath(adminRoutes.examWindows);
  revalidatePath(planRoutes.plan);
  revalidatePath("/profile", "layout");
  refresh();
}

export async function saveExamWindow(_prev: WindowFormState, formData: FormData): Promise<WindowFormState> {
  const admin = await getAdmin();
  if (!admin) return { error: "Only admins can change exam windows." };
  const parsed = read(formData);
  if ("error" in parsed) return { error: parsed.error };
  const id = String(formData.get("id") ?? "");
  const db = await createClient();
  const { data, error } = id
    ? await db.from("exam_windows").update(parsed.values).eq("id", id).select("id").maybeSingle()
    : await db.from("exam_windows").insert({ exam: "cpss", ...parsed.values }).select("id").maybeSingle();
  if (error || !data) {
    console.error("[admin] exam window save failed", { code: error?.code, message: error?.message });
    return { error: error?.code === "23505" ? "There is already a window on that exam date." : "Could not save. Please try again." };
  }
  const log = createAdminClient();
  if (log) {
    await logActivity(log, {
      actorId: admin.id,
      action: "exam_window",
      targetType: "exam_window",
      targetId: String(data.id),
      targetLabel: parsed.values.label,
      details: { change: id ? "Changed" : "Added", ...parsed.values },
    });
  }
  revalidateWindows();
  return { saved: true };
}

export async function deleteExamWindow(id: string): Promise<{ error?: string }> {
  const admin = await getAdmin();
  if (!admin) return { error: "Only admins can change exam windows." };
  const db = await createClient();
  const { data, error } = await db.from("exam_windows").delete().eq("id", id).select("id, label, exam_date").maybeSingle();
  if (error || !data) return { error: "Could not delete. Please try again." };
  const log = createAdminClient();
  if (log) {
    await logActivity(log, {
      actorId: admin.id,
      action: "exam_window",
      targetType: "exam_window",
      targetId: id,
      targetLabel: String(data.label),
      details: { change: "Deleted", exam_date: data.exam_date },
    });
  }
  revalidateWindows();
  return {};
}
