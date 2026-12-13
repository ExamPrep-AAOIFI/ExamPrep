import { Pill, type PillTone } from "@/components/admin/admin-ui";
import { FEEDBACK_STATUS_LABELS, type FeedbackStatus } from "@/lib/help/feedback";

const TONES: Record<FeedbackStatus, PillTone> = { new: "info", replied: "valid", closed: "muted" };

/** New / Replied / Closed. */
export function MessageStatus({ status }: { status: FeedbackStatus }) {
  return <Pill tone={TONES[status]}>{FEEDBACK_STATUS_LABELS[status]}</Pill>;
}
