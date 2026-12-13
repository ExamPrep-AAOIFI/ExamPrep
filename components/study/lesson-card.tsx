import { Check, ChevronRight, Clock, Lock } from "lucide-react";
import Link from "next/link";

import { LessonStatusBadge } from "@/components/learning/lesson-status-badge";
import type { LessonMeta } from "@/lib/content/types";
import type { LessonStatus } from "@/lib/learning/types";
import { cn } from "@/lib/utils";

/**
 * A lesson on the learning path. The whole card is a link. `status` is the
 * student's (left out while it loads); Locked lessons open in Preview.
 */
export function LessonCard({
  href,
  position,
  lesson,
  status,
}: {
  href: string;
  position: number;
  lesson: LessonMeta;
  status?: LessonStatus;
}) {
  const preview = lesson.goals.slice(0, 2);
  const more = lesson.goals.length - preview.length;
  return (
    <Link
      href={href}
      className="group flex gap-4 rounded-lg border border-border bg-card p-4 shadow-soft transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-px hover:border-primary/35 hover:shadow-md active:translate-y-0 sm:gap-5 sm:p-5"
    >
      <span
        aria-hidden
        className={cn(
          "grid size-10 shrink-0 place-items-center rounded-full border font-serif text-lg font-semibold tabular-nums",
          status === "passed"
            ? "border-valid bg-valid-soft text-valid-strong"
            : status === "locked"
              ? "border-border bg-muted text-muted-foreground"
              : "border-primary/20 bg-secondary text-secondary-foreground",
        )}
      >
        {status === "passed" ? (
          <Check className="size-5" strokeWidth={2.5} />
        ) : status === "locked" ? (
          <Lock className="size-4" />
        ) : (
          position
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-2.5">
        <span className="flex items-start justify-between gap-3">
          <span className="font-serif text-[1.1875rem] leading-snug font-semibold text-heading">
            <span className="sr-only">Lesson {position}: </span>
            {lesson.title}
          </span>
          <ChevronRight
            aria-hidden
            className="mt-1 size-5 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-primary"
          />
        </span>
        <span className="sr-only">Goals:</span>
        <ul className="space-y-1 text-[0.9375rem] leading-snug text-muted-foreground">
          {preview.map((goal) => (
            <li key={goal} className="flex gap-2">
              <span aria-hidden className="mt-[0.55em] size-1 shrink-0 rounded-full bg-gold" />
              {goal}
            </li>
          ))}
          {more > 0 ? (
            <li className="pl-3 text-sm">+ {more} more goal{more === 1 ? "" : "s"}</li>
          ) : null}
        </ul>
        <span className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Clock aria-hidden className="size-4" />
            {lesson.estimatedMinutes} min
          </span>
          {status ? <LessonStatusBadge status={status} /> : null}
          {status === "locked" ? <span>Open in Preview</span> : null}
        </span>
      </span>
    </Link>
  );
}
