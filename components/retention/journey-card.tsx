import { Check, Sparkles } from "lucide-react";

import type { Journey } from "@/lib/retention/journey";
import { cn } from "@/lib/utils";

/** Home: "30 Days with the Standards" — study days so far, milestones, and a quiet card when done. */
export function JourneyCard({ journey }: { journey: Journey }) {
  const done = journey.doneOn !== null;
  const percent = Math.round((journey.day / journey.total) * 100);
  return (
    <section aria-labelledby="journey-heading" className={cn("surface p-4 md:p-5", done && "border-gold bg-gold-soft/40")}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="journey-heading" className="text-xl font-normal text-heading">
            30 Days with the Standards
          </h2>
          <p className="mt-0.5 text-[0.9375rem] text-muted-foreground">
            {done
              ? "You studied on 30 days. MashaAllah, that's a real habit now."
              : `Day ${journey.day} of ${journey.total}. A missed day never resets it; it just adds a day.`}
          </p>
        </div>
        {done ? <Sparkles aria-hidden className="size-6 shrink-0 text-gold-strong" /> : null}
      </div>
      <div
        className="mt-4 h-2 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-label="30-day journey"
        aria-valuemin={0}
        aria-valuemax={journey.total}
        aria-valuenow={journey.day}
      >
        <div className="h-full animate-grow-x rounded-full bg-primary" style={{ width: `${percent}%` }} />
      </div>
      <ol className="mt-3 flex justify-between text-sm" aria-label="Milestones">
        {journey.milestones.map((m) => (
          <li key={m.day} className={cn("flex items-center gap-1", m.reached ? "font-medium text-valid-strong" : "text-muted-foreground")}>
            {m.reached ? <Check aria-hidden className="size-4" /> : null}
            Day {m.day}
          </li>
        ))}
      </ol>
    </section>
  );
}
