import { CircleCheck, CircleDashed, CircleDot, Lock } from "lucide-react";

import { LESSON_STATUS_LABELS, type LessonStatus } from "@/lib/learning/types";
import { cn } from "@/lib/utils";

const STYLES: Record<LessonStatus, { icon: typeof Lock; className: string }> = {
  locked: { icon: Lock, className: "border-border bg-muted text-muted-foreground" },
  ready: { icon: CircleDot, className: "border-primary/30 bg-secondary text-secondary-foreground" },
  in_progress: { icon: CircleDashed, className: "border-gold bg-gold-soft text-gold-strong" },
  passed: { icon: CircleCheck, className: "border-valid/50 bg-valid-soft text-valid-strong" },
};

/** Locked / Ready / In progress / Passed. */
export function LessonStatusBadge({
  status,
  className,
}: {
  status: LessonStatus;
  className?: string;
}) {
  const { icon: Icon, className: tone } = STYLES[status];
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        tone,
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5" />
      {LESSON_STATUS_LABELS[status]}
    </span>
  );
}
