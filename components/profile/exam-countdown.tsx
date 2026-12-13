import { CalendarClock } from "lucide-react";

import { IconTile } from "@/components/ui/list-row";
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
    <div className={cn("surface flex min-h-14 items-center gap-3 px-4 py-3", className)}>
      <IconTile tone="gold">
        <CalendarClock />
      </IconTile>
      <div className="min-w-0">
        <p className="font-serif text-xl leading-tight font-semibold text-heading tabular-nums">
          {countdownLabel(days)}
        </p>
        <p className="mt-0.5 text-sm text-muted-foreground">CPSS exam · {formatted}</p>
      </div>
    </div>
  );
}
