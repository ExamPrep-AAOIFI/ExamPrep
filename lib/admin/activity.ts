/** Labels for the activity log (safe for server and browser code). */

export const ACTIVITY_ACTIONS = {
  role_change: "Role changed",
  suspend: "User suspended",
  unsuspend: "User unsuspended",
  report_status: "Report status changed",
  report_note: "Report note changed",
  report_assign: "Report assigned",
  announcement_create: "Announcement created",
  announcement_update: "Announcement changed",
  announcement_delete: "Announcement deleted",
  edit_submit: "Edit submitted",
  edit_approve: "Edit approved",
  edit_reject: "Edit rejected",
  edit_merge: "Edit merged",
  publish_change: "Publish status change",
  export: "Data exported",
  message_reply: "Message replied to",
  message_status: "Message status changed",
  exam_settings: "Exam settings changed",
  exam_window: "Exam window changed",
  login_help: "Login help",
  certificates_enabled: "Certificates turned on or off",
  certificate_revoke: "Certificate revoked",
} as const;

export type ActivityAction = keyof typeof ACTIVITY_ACTIONS;

export function activityLabel(action: string): string {
  return ACTIVITY_ACTIONS[action as ActivityAction] ?? action.replace(/_/g, " ");
}

/** One line of details for a log entry, from its JSON details. */
export function activityDetails(action: string, details: Record<string, unknown>): string {
  const s = (v: unknown) => (v == null || v === "" ? "—" : String(v));
  switch (action) {
    case "role_change":
    case "report_status":
    case "message_status":
      return `${s(details.from)} → ${s(details.to)}${details.note ? ` · “${s(details.note)}”` : ""}`;
    case "report_assign":
      return details.to ? `to ${s(details.to)}` : "unassigned";
    case "suspend":
      return details.reason ? `Reason: ${s(details.reason)}` : "";
    case "report_note":
      return details.note ? `“${s(details.note)}”` : "Note cleared";
    case "announcement_create":
    case "announcement_update":
      return `Audience: ${s(details.audience)}`;
    case "message_reply":
      return details.reply ? `“${s(details.reply)}”` : "";
    case "export":
      return `${s(details.kind)} · ${s(details.rows)} rows`;
    case "login_help":
      return s(details.change);
    case "exam_window":
      return [s(details.change), details.exam_date ? `exam ${s(details.exam_date)}` : "", details.registration_deadline ? `register by ${s(details.registration_deadline)}` : ""]
        .filter(Boolean)
        .join(" · ");
    case "certificates_enabled":
      return details.to ? "Turned on" : "Turned off";
    case "certificate_revoke":
      return details.reason ? `Reason: ${s(details.reason)}` : "";
    case "exam_settings": {
      const before = (details.before ?? {}) as Record<string, unknown>;
      const after = (details.after ?? {}) as Record<string, unknown>;
      const names: Record<string, string> = {
        question_count: "questions",
        duration_minutes: "minutes",
        pass_mark: "pass mark %",
        true_false_share: "true/false %",
      };
      const changed = Object.keys(names)
        .filter((k) => before[k] !== after[k])
        .map((k) => `${names[k]}: ${s(before[k])} → ${s(after[k])}`);
      return changed.join(" · ") || "No change";
    }
    default: {
      const parts = Object.entries(details)
        .filter(([, v]) => v != null && typeof v !== "object")
        .map(([k, v]) => `${k}: ${String(v)}`);
      return parts.join(" · ");
    }
  }
}
