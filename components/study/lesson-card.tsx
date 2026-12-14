import { Check, Lock } from "lucide-react";

import { ListRow, type TileTone } from "@/components/ui/list-row";
import type { LessonMeta } from "@/lib/content/types";
import { LESSON_STATUS_LABELS, type LessonStatus } from "@/lib/learning/types";

const TILE: Record<LessonStatus, TileTone> = {
  ready: "primary",
  in_progress: "gold",
  passed: "valid",
  locked: "muted",
};

/**
 * A lesson in the standard's "All lessons" list: number tile (a check when
 * passed, a lock when locked), title, minutes and status. `status` is the
 * student's (left out while it loads). Locked lessons show only their title and objectives.
 */
export function LessonRow({
  href,
  position,
  lesson,
  status,
  bestScore,
  loading = false,
}: {
  /** The student's progress is still loading: a neutral row, no status yet. */
  loading?: boolean;
  href: string;
  position: number;
  lesson: LessonMeta;
  status?: LessonStatus;
  bestScore?: number | null;
}) {
  const details = [
    `Lesson ${position}`,
    `${lesson.estimatedMinutes} min`,
    status === "locked"
      ? "Locked"
      : status
        ? LESSON_STATUS_LABELS[status]
        : null,
    status && status !== "passed" && bestScore != null ? `best ${Math.round(bestScore * 100)}%` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <ListRow
      href={href}
      tone={loading ? "muted" : status ? TILE[status] : "soft"}
      icon={status === "passed" ? <Check /> : status === "locked" ? <Lock /> : position}
      title={lesson.title}
      details={details}
    />
  );
}
