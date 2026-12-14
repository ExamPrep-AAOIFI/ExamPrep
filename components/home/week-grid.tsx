import type { WeekDay } from "@/lib/home/week";
import { cn } from "@/lib/utils";

const ROWS = [
  { key: "minutes", label: "Study", dot: "bg-primary", say: (n: number) => `${n} min studied` },
  { key: "reviews", label: "Review", dot: "bg-gold", say: (n: number) => `${n} ${n === 1 ? "review answer" : "review answers"}` },
  { key: "quizzes", label: "Quiz", dot: "bg-heading", say: (n: number) => `${n} ${n === 1 ? "quiz" : "quizzes"}` },
] as const;

const LONG = new Intl.DateTimeFormat("en-GB", { weekday: "long", timeZone: "UTC" });
const SHORT = new Intl.DateTimeFormat("en-GB", { weekday: "narrow", timeZone: "UTC" });

/**
 * Home → This week: Monday to Sunday, a dot where the student studied,
 * reviewed or finished a quiz. A real table, so screen readers read each
 * day's numbers; today's column is brighter.
 */
export function WeekGrid({ days }: { days: WeekDay[] }) {
  return (
    <div className="surface p-4 md:p-5">
      <table className="w-full table-fixed border-separate border-spacing-y-1.5 text-sm">
        <caption className="sr-only">This week, Monday to Sunday</caption>
        <thead>
          <tr>
            <th scope="col" className="w-[4.5rem] sm:w-24">
              <span className="sr-only">Activity</span>
            </th>
            {days.map((d) => {
              const date = new Date(`${d.day}T00:00:00Z`);
              return (
                <th
                  key={d.day}
                  scope="col"
                  aria-current={d.today ? "date" : undefined}
                  className={cn(
                    "pb-1 text-center text-xs font-medium",
                    d.today ? "text-heading" : "text-muted-foreground",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn("mx-auto grid size-7 place-items-center rounded-full", d.today && "bg-pill text-pill-foreground")}
                  >
                    {SHORT.format(date)}
                  </span>
                  <span className="sr-only">
                    {LONG.format(date)}
                    {d.today ? " (today)" : ""}
                  </span>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {ROWS.map((row) => (
            <tr key={row.key}>
              <th scope="row" className="pr-2 text-left text-xs font-medium text-muted-foreground sm:text-sm">
                {row.label}
              </th>
              {days.map((d) => {
                const n = d[row.key];
                return (
                  <td key={d.day} className="text-center">
                    <span
                      aria-hidden
                      className={cn(
                        "mx-auto block size-3.5 rounded-full",
                        n > 0 ? row.dot : d.future ? "border border-dashed border-border" : "border border-border",
                        d.today && n === 0 && "border-foreground/40",
                        !d.today && n > 0 && "opacity-75",
                      )}
                    />
                    <span className="sr-only">{d.future ? "Not yet" : n > 0 ? row.say(n) : "None"}</span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
