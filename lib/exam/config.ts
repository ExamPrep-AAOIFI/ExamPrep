import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { DEFAULT_EXAM_SETTINGS } from "./settings";

/** The mock exam settings, from exam_settings (Admin → Exam settings). */
export type ExamSettings = {
  questionCount: number;
  /** Null: no time limit. */
  durationMinutes: number | null;
  /** Null: no pass mark (no pass/fail on results). */
  passMark: number | null;
  /** Share of true/false questions, 0–100. */
  trueFalseShare: number;
  updatedAt: string | null;
};

/** Reads the settings with any signed-in client; defaults if the row can't be read. */
export async function readExamSettings(db: SupabaseClient): Promise<{ settings: ExamSettings; ok: boolean }> {
  const { data, error } = await db
    .from("exam_settings")
    .select("question_count, duration_minutes, pass_mark, true_false_share, updated_at")
    .maybeSingle();
  if (error || !data) {
    if (error) console.error("[exam] settings read failed", { code: error.code, message: error.message });
    return { settings: { ...DEFAULT_EXAM_SETTINGS, updatedAt: null }, ok: false };
  }
  return {
    ok: true,
    settings: {
      questionCount: Number(data.question_count),
      durationMinutes: data.duration_minutes == null ? null : Number(data.duration_minutes),
      passMark: data.pass_mark == null ? null : Number(data.pass_mark),
      trueFalseShare: Number(data.true_false_share),
      updatedAt: data.updated_at ? String(data.updated_at) : null,
    },
  };
}
