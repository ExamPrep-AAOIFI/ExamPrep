import Link from "next/link";

import type { QuickStats as Stats } from "@/lib/profile/data";
import { cn } from "@/lib/utils";

/** Lessons passed, quizzes taken, average score and current streak. */
export function QuickStats({
  stats,
  streak,
  href,
}: {
  stats: Stats;
  streak: number;
  /** Each tile links here (the Progress screen), when given. */
  href?: string;
}) {
  const items = [
    { label: "Lessons passed", value: String(stats.lessonsPassed) },
    { label: "Quizzes taken", value: String(stats.quizzesTaken) },
    {
      label: "Average score",
      value: stats.averageScore == null ? "–" : `${Math.round(stats.averageScore * 100)}%`,
    },
    { label: "Current streak", value: `${streak}`, unit: streak === 1 ? "day" : "days" },
  ];
  const tile = "block h-full rounded-lg bg-muted/60 px-2 py-4 text-center sm:px-3";
  return (
    <ul aria-label="Your stats" className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
      {items.map((item) => {
        const body = (
          <>
            <span className="block font-serif text-[1.75rem] leading-none font-semibold text-heading tabular-nums">
              {item.value}
              {item.unit ? (
                <span className="ml-1 font-sans text-sm font-normal text-muted-foreground">{item.unit}</span>
              ) : null}
            </span>
            <span className="mt-2 block text-xs leading-tight font-medium text-muted-foreground sm:text-sm">
              {item.label}
            </span>
          </>
        );
        return (
          <li key={item.label}>
            {href ? (
              <Link href={href} className={cn(tile, "transition-colors hover:bg-secondary")}>
                {body}
              </Link>
            ) : (
              <div className={tile}>{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
