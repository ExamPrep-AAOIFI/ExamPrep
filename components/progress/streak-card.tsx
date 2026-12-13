import { Flame, Snowflake, Trophy } from "lucide-react";

import { FREEZE_EVERY_DAYS, MAX_FREEZES } from "@/lib/progress/settings";
import type { CalendarDay } from "@/lib/progress/data";
import type { StreakSummary } from "@/lib/profile/dates";
import { cn } from "@/lib/utils";

const fullDate = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const shortDate = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

const STATE_LABEL: Record<CalendarDay["state"], string> = {
  active: "goal met",
  freeze: "freeze used",
  missed: "missed",
  future: "still to come",
  none: "no activity",
};

/** Current and best streak, freezes, and a 4-week calendar. */
export function StreakCard({ streak, calendar }: { streak: StreakSummary; calendar: CalendarDay[] }) {
  return (
    <div className="surface p-4 md:p-5">
      <dl className="grid grid-cols-3 gap-2 sm:gap-3">
        <Stat icon={<Flame aria-hidden className="size-4" />} label="Current" value={streak.current} unit="days" />
        <Stat icon={<Trophy aria-hidden className="size-4" />} label="Best" value={streak.best} unit="days" />
        <Stat icon={<Snowflake aria-hidden className="size-4" />} label="Freezes" value={streak.freezes} unit={`of ${MAX_FREEZES}`} />
      </dl>

      <div className="mt-5">
        <div aria-hidden className="grid grid-cols-7 gap-1.5 text-center text-xs text-muted-foreground">
          {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
            <span key={i}>{d}</span>
          ))}
        </div>
        <ol aria-label="The last 4 weeks" className="mt-1.5 grid grid-cols-7 gap-1.5">
          {calendar.map((c) => (
            <li
              key={c.day}
              aria-label={`${fullDate(c.day)}${c.today ? " (today)" : ""}: ${STATE_LABEL[c.state]}`}
              className={cn(
                "grid aspect-square place-items-center rounded-md text-xs font-medium tabular-nums",
                c.state === "active" && "bg-primary text-primary-foreground",
                c.state === "freeze" && "border border-info bg-info-soft text-info-strong",
                c.state === "missed" && "bg-muted text-muted-foreground",
                c.state === "none" && "bg-muted/50 text-muted-foreground",
                c.state === "future" && "border border-dashed border-border text-muted-foreground/60",
                c.today && "ring-2 ring-gold ring-offset-1 ring-offset-card",
              )}
            >
              {c.state === "freeze" ? <Snowflake aria-hidden className="size-3.5" /> : Number(c.day.slice(8))}
            </li>
          ))}
        </ol>
        <ul aria-hidden className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <li className="flex items-center gap-1.5"><span className="size-3 rounded-sm bg-primary" />Goal met</li>
          <li className="flex items-center gap-1.5"><span className="size-3 rounded-sm border border-info bg-info-soft" />Freeze used</li>
          <li className="flex items-center gap-1.5"><span className="size-3 rounded-sm bg-muted" />Missed</li>
          <li className="flex items-center gap-1.5"><span className="size-3 rounded-sm ring-2 ring-gold" />Today</li>
        </ul>
      </div>

      <div className="mt-5 border-t border-border/70 pt-4 text-[0.9375rem] leading-relaxed">
        <p>
          Earn a freeze for every {FREEZE_EVERY_DAYS} days in a row that meet your goal (you can hold {MAX_FREEZES}). A
          missed day uses one automatically and keeps your streak.
        </p>
        {streak.freezesUsed.length ? (
          <p className="mt-2 text-info-strong">
            <Snowflake aria-hidden className="mr-1 inline size-4 align-[-0.15em]" />
            Freeze used on {streak.freezesUsed.slice(0, 3).map(shortDate).join(", ")}
            {streak.freezesUsed.length > 3 ? ` and ${streak.freezesUsed.length - 3} more` : ""}.
          </p>
        ) : null}
      </div>
    </div>
  );
}

function Stat({ icon, label, value, unit }: { icon: React.ReactNode; label: string; value: number; unit: string }) {
  return (
    <div className="rounded-lg bg-muted/60 px-2 py-3 text-center sm:px-3">
      <dt className="flex items-center justify-center gap-1 text-xs font-medium text-gold-strong sm:text-sm">
        {icon}
        {label}
      </dt>
      <dd className="mt-1 font-serif text-2xl font-semibold text-heading tabular-nums">
        {value} <span className="font-sans text-xs font-normal text-muted-foreground sm:text-sm">{unit}</span>
      </dd>
    </div>
  );
}
