import Link from "next/link";

import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

/** Home → Today: minutes against the daily goal, the streak and reviews due. */
export function TodayCard({
  minutes,
  goal,
  streak,
  reviewsDue,
  reviewHref,
  progressHref,
}: {
  minutes: number;
  goal: number;
  streak: number;
  /** Null when the review schedule can't be read. */
  reviewsDue: number | null;
  reviewHref: string;
  progressHref: string;
}) {
  const met = minutes >= goal;
  const tile = "block h-full rounded-lg bg-muted/60 px-3 py-4 transition-colors hover:bg-secondary";
  const value = "block font-serif text-[1.75rem] leading-none font-semibold text-heading tabular-nums";
  const unit = "ml-1 font-sans text-sm font-normal text-muted-foreground";
  const label = "mt-2 block text-xs leading-tight font-medium text-muted-foreground sm:text-sm";

  return (
    <div className="surface p-4 md:p-5">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span id="today-goal" className="font-medium text-heading">
          {met ? "Daily goal met" : "Daily goal"}
        </span>
        <span className="text-muted-foreground tabular-nums">
          {minutes} of {goal} min
        </span>
      </div>
      <Progress value={(minutes / goal) * 100} tone={met ? "gold" : "primary"} aria-labelledby="today-goal" className="mt-2" />
      <ul className="mt-4 grid grid-cols-3 gap-2 sm:gap-3" aria-label="Today">
        <li>
          <Link href={progressHref} className={tile}>
            <span className={value}>
              {minutes}
              <span className={unit}>min</span>
            </span>
            <span className={label}>Studied today</span>
          </Link>
        </li>
        <li>
          <Link href={progressHref} className={tile}>
            <span className={value}>
              {streak}
              <span className={unit}>{streak === 1 ? "day" : "days"}</span>
            </span>
            <span className={label}>Streak</span>
          </Link>
        </li>
        <li>
          <Link href={reviewHref} className={cn(tile, reviewsDue ? "ring-1 ring-primary/30" : "")}>
            <span className={value}>{reviewsDue ?? "–"}</span>
            <span className={label}>Reviews due</span>
          </Link>
        </li>
      </ul>
    </div>
  );
}
