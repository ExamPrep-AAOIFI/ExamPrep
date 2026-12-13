import type { ReportStatus } from "@/lib/reports";

import { Pill, type PillTone } from "./admin-ui";

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  new: "New",
  checking: "Checking",
  fixed: "Fixed",
  rejected: "Rejected",
};

const TONES: Record<ReportStatus, PillTone> = {
  new: "info",
  checking: "gold",
  fixed: "valid",
  rejected: "muted",
};

export function AdminReportStatus({ status }: { status: ReportStatus }) {
  return <Pill tone={TONES[status]}>{REPORT_STATUS_LABELS[status]}</Pill>;
}
