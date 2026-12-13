import { CalendarClock } from "lucide-react";

import { countdownLabel, daysBetween } from "@/lib/profile/dates";
import { cn } from "@/lib/utils";

/** "43 days to go" until the CPSS exam. Used in Profile and on Home. */
export function ExamCountdown({
  examDate,
  today,
  className,
}: {
  examDate: string;
  today: string;
  className?: string;
}) {
  const days = daysBetween(today, examDate);
  const formatted = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${examDate}T00:00:00Z`));
  return (
    <div className={cn("flex items-center gap-4 rounded-xl border border-gold bg-gold-soft p-4", className)}>
      <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-card text-gold-strong">
        <CalendarClock aria-hidden className="size-6" />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-gold-strong">CPSS exam · {formatted}</p>
        <p className="font-serif text-2xl leading-tight font-semibold text-heading tabular-nums">
          {countdownLabel(days)}
        </p>
      </div>
    </div>
  );
}
