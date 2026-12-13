import type { WeekDay } from "@/lib/progress/data";
import { cn } from "@/lib/utils";

const weekday = (day: string, style: "short" | "long") =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: style, timeZone: "UTC" });

/**
 * Minutes on each of the last 7 days against the daily goal: bars grow
 * up (off with reduced motion), the goal is a dashed line. Screen readers
 * get a table instead of the drawing.
 */
export function WeekChart({ week, goal }: { week: WeekDay[]; goal: number }) {
  const max = Math.max(goal * 1.5, ...week.map((d) => d.minutes), 1);
  const goalAt = (goal / max) * 100;
  const total = week.reduce((n, d) => n + d.minutes, 0);
  const met = week.filter((d) => d.minutes >= d.goal).length;

  return (
    <figure className="surface p-4 md:p-5">
      <figcaption className="flex items-baseline justify-between gap-3">
        <span className="font-serif text-2xl font-semibold text-heading tabular-nums">
          {total} <span className="font-sans text-base font-normal text-muted-foreground">min</span>
        </span>
        <span className="text-sm text-muted-foreground">
          Goal met on {met} of 7 days
        </span>
      </figcaption>
      <p aria-hidden className="mt-1 flex items-center gap-2 text-xs font-semibold text-gold-strong">
        <span className="w-5 border-t-2 border-dashed border-gold" />
        Daily goal: {goal} min
      </p>

      <div aria-hidden className="relative mt-6 h-40">
        <div
          className="absolute inset-x-0 border-t-2 border-dashed border-gold"
          style={{ bottom: `${goalAt}%` }}
        />
        <div className="absolute inset-0 grid grid-cols-7 items-end gap-2 sm:gap-3">
          {week.map((d, i) => (
            <div key={d.day} className="flex h-full flex-col justify-end">
              <span className="mb-1 text-center text-xs text-muted-foreground tabular-nums">{d.minutes || ""}</span>
              <div
                className={cn(
                  "w-full origin-bottom animate-grow-y rounded-t-md",
                  d.minutes >= d.goal ? "bg-primary" : "bg-primary/35",
                  d.minutes === 0 && "bg-border",
                )}
                style={{ height: d.minutes ? `${(d.minutes / max) * 100}%` : "3px", animationDelay: `${i * 50}ms` }}
              />
            </div>
          ))}
        </div>
      </div>
      <div aria-hidden className="mt-2 grid grid-cols-7 gap-2 text-center text-xs text-muted-foreground sm:gap-3">
        {week.map((d, i) => (
          <span key={d.day} className={cn(i === 6 && "font-semibold text-heading")}>
            {i === 6 ? "Today" : weekday(d.day, "short")}
          </span>
        ))}
      </div>

      <table className="sr-only">
        <caption>Minutes studied in the last 7 days</caption>
        <thead>
          <tr>
            <th scope="col">Day</th>
            <th scope="col">Minutes</th>
            <th scope="col">Goal</th>
          </tr>
        </thead>
        <tbody>
          {week.map((d, i) => (
            <tr key={d.day}>
              <th scope="row">{i === 6 ? "Today" : weekday(d.day, "long")}</th>
              <td>{d.minutes}</td>
              <td>{d.minutes >= d.goal ? `${d.goal} (met)` : d.goal}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
