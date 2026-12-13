/*
 * "Report a problem": the shared, client-safe parts. The Server Function
 * (app/reports/actions.ts) checks everything again and works out the
 * location label itself.
 */

export const REPORT_TYPES = [
  { value: "wrong_info", label: "Wrong information" },
  { value: "unclear", label: "Unclear" },
  { value: "typo", label: "Typo" },
  { value: "other", label: "Other" },
] as const;

export type ReportType = (typeof REPORT_TYPES)[number]["value"];

export const REPORT_MESSAGE_MIN = 10;
export const REPORT_MESSAGE_MAX = 1000;
export const REPORTS_PER_DAY = 10;

export const REPORT_STATUSES = ["new", "checking", "fixed", "rejected"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

/** Where the problem is. Sent by the button, never typed by the student. */
export type ReportLocation =
  | { kind: "card"; standard: string; lesson: number; cardKey: string; cardTitle: string }
  | { kind: "keyPoint"; standard: string; keyPoint: string }
  | { kind: "term"; standard: string; termId: string }
  /** lesson 0: a mock exam question. */
  | { kind: "question"; standard: string; lesson: number; questionId: string };

export function reportTypeLabel(type: string): string {
  return REPORT_TYPES.find((t) => t.value === type)?.label ?? "Other";
}
