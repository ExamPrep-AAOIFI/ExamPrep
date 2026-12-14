import "server-only";

import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

/** A CPSS exam sitting students can choose (table exam_windows). */
export type ExamWindow = {
  id: string;
  label: string;
  /** "YYYY-MM-DD" */
  examDate: string;
  /** "YYYY-MM-DD", or null when unknown. */
  registrationDeadline: string | null;
  note: string | null;
};

/**
 * Upcoming CPSS windows (exam date today or later), soonest first. Empty if
 * the table is missing or unreadable, so callers fall back to "Not sure yet".
 */
export async function getExamWindows(supabase: Client, today: string, includePast = false): Promise<ExamWindow[]> {
  let query = supabase
    .from("exam_windows")
    .select("id, label, exam_date, registration_deadline, note")
    .eq("exam", "cpss")
    .order("exam_date", { ascending: true });
  if (!includePast) query = query.gte("exam_date", today);
  const { data, error } = await query;
  if (error || !data) return [];
  return data.map((row) => ({
    id: String(row.id),
    label: String(row.label),
    examDate: String(row.exam_date),
    registrationDeadline: row.registration_deadline ? String(row.registration_deadline) : null,
    note: row.note ? String(row.note) : null,
  }));
}

/** The window whose exam date matches the student's, if any. */
export function windowFor(windows: ExamWindow[], examDate: string | null): ExamWindow | null {
  return examDate ? (windows.find((w) => w.examDate === examDate) ?? null) : null;
}
