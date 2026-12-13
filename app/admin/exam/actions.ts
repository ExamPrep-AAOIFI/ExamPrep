"use server";

import { refresh, revalidatePath } from "next/cache";

import { getAdmin } from "@/lib/admin/auth";
import { adminRoutes } from "@/lib/admin/routes";
import { EXAM_LIMITS } from "@/lib/exam/settings";
import { practiceRoutes } from "@/lib/practice/routes";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/*
 * Admin → Exam settings (admins only). Saved with the admin's own session
 * through admin_set_exam_settings(), which checks is_admin() again and
 * logs the change in admin_activity.
 */

export type ExamSettingsState = { ok?: boolean; error?: string };

type Limit = { min: number; max: number };

/** A whole number in range; "" is null when the setting may be empty. */
function readNumber(value: FormDataEntryValue | null, limit: Limit, optional: boolean): number | null | undefined {
  const text = String(value ?? "").trim();
  if (text === "") return optional ? null : undefined;
  const n = Number(text);
  return Number.isInteger(n) && n >= limit.min && n <= limit.max ? n : undefined;
}

export async function saveExamSettings(_prev: ExamSettingsState, formData: FormData): Promise<ExamSettingsState> {
  if (!getSupabaseEnv()) return { error: "Supabase is not set up." };
  const admin = await getAdmin();
  if (!admin) return { error: "Only admins can change the exam settings." };

  const count = readNumber(formData.get("question_count"), EXAM_LIMITS.questionCount, false);
  const duration = readNumber(formData.get("duration_minutes"), EXAM_LIMITS.durationMinutes, true);
  const passMark = readNumber(formData.get("pass_mark"), EXAM_LIMITS.passMark, true);
  const share = readNumber(formData.get("true_false_share"), EXAM_LIMITS.trueFalseShare, false);
  const L = EXAM_LIMITS;
  if (count == null) return { error: `Questions: a whole number from ${L.questionCount.min} to ${L.questionCount.max}.` };
  if (duration === undefined) {
    return { error: `Time limit: leave it empty, or ${L.durationMinutes.min} to ${L.durationMinutes.max} minutes.` };
  }
  if (passMark === undefined) return { error: `Pass mark: leave it empty, or ${L.passMark.min} to ${L.passMark.max}%.` };
  if (share == null) return { error: `True/false share: ${L.trueFalseShare.min} to ${L.trueFalseShare.max}%.` };

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_exam_settings", {
    p_question_count: count,
    p_duration_minutes: duration,
    p_pass_mark: passMark,
    p_true_false_share: share,
  });
  if (error) {
    console.error("[admin] exam settings failed", { code: error.code, message: error.message });
    return { error: "The settings could not be saved. Please try again." };
  }
  revalidatePath(adminRoutes.examSettings);
  revalidatePath(adminRoutes.home);
  revalidatePath("/admin/activity");
  revalidatePath(practiceRoutes.mock);
  refresh();
  return { ok: true };
}
