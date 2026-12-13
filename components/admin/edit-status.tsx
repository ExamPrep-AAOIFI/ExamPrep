import { EDIT_STATUS_LABELS, type EditStatus } from "@/lib/admin/edit-types";

import { Pill, type PillTone } from "./admin-ui";

const TONES: Record<EditStatus, PillTone> = {
  waiting: "info",
  approved: "gold",
  merged: "valid",
  rejected: "muted",
  conflict: "invalid",
};

export function EditStatusPill({ status }: { status: EditStatus }) {
  return <Pill tone={TONES[status]}>{EDIT_STATUS_LABELS[status]}</Pill>;
}

export function SelfApprovedPill() {
  return <Pill tone="warning">Self-approved</Pill>;
}
