import type { QuestionFields, TermFields } from "./content-files";

/** What an edit changes (shared by the editor pages and the server). */
export type EditTarget =
  | { kind: "card"; standard: string; lesson: number; key: string }
  | { kind: "details"; standard: string; lesson: number }
  | { kind: "keyPoint"; standard: string; index: number }
  | { kind: "term"; standard: string; id: string }
  | { kind: "question"; standard: string; lesson: number; id: string };

export type EditValue = string | TermFields | QuestionFields;

export type SubmitEditInput = {
  target: EditTarget;
  value: EditValue;
  /** The blob sha the editor started from (null when read from the local build). */
  baseSha: string | null;
  reportIds: string[];
  summary: string;
};

export type SubmitEditResult = { ok: false; error: string };

export const EDIT_STATUSES = ["waiting", "approved", "merged", "rejected", "conflict"] as const;
export type EditStatus = (typeof EDIT_STATUSES)[number];

export const EDIT_STATUS_LABELS: Record<EditStatus, string> = {
  waiting: "Waiting for review",
  approved: "Approved",
  merged: "Merged",
  rejected: "Rejected",
  conflict: "Conflict",
};
