import { cn } from "@/lib/utils";

/*
 * A small bar chart in our tokens (one series, `primary`), for the stats
 * page. The bars are decoration for sighted readers (with a hover label);
 * the same numbers are in a table under "Show as table", which screen
 * readers and keyboards use.
 */

export type BarDatum = { key: string; label: string; value: number | null };

export function BarChart({
  title,
  description,
  data,
  format = (v) => String(v),
  max,
}: {
  title: string;
  /** One line under the title, e.g. the period total. */
  description?: string;
  data: BarDatum[];
  format?: (value: number) => string;
  /** Top of the scale (default: the largest value). */
  max?: number;
}) {
  const top = max ?? Math.max(1, ...data.map((d) => d.value ?? 0));
  const peak = data.reduce<BarDatum | null>((best, d) => (d.value != null && (!best || d.value > (best.value ?? 0)) ? d : best), null);
  const first = data[0];
  const last = data[data.length - 1];
  return (
    <figure className="surface p-4 md:p-5">
      <figcaption>
        <span className="block font-medium text-heading">{title}</span>
        {description ? <span className="mt-0.5 block text-sm text-muted-foreground">{description}</span> : null}
      </figcaption>
      <div className="mt-4 flex items-baseline justify-between text-xs text-muted-foreground tabular-nums" aria-hidden>
        <span>{format(top)}</span>
        {peak && peak.value ? <span>Peak {format(peak.value)} · {peak.label}</span> : null}
      </div>
      <div aria-hidden className="mt-1 flex h-28 items-end gap-[2px] border-b border-border">
        {data.map((d) => {
          const h = d.value == null ? 0 : Math.max(d.value > 0 ? 3 : 0, (d.value / top) * 100);
          return (
            <div key={d.key} className="group relative flex h-full min-w-0 flex-1 items-end">
              <div
                className={cn(
                  "w-full origin-bottom rounded-t-[4px] bg-primary transition-opacity group-hover:opacity-80",
                  d.value == null && "bg-transparent",
                )}
                style={{ height: `${h}%` }}
              />
              <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 rounded-md border border-border bg-popover px-2 py-1 text-xs whitespace-nowrap text-popover-foreground shadow-soft group-hover:block">
                {d.label}: <strong className="tabular-nums">{d.value == null ? "—" : format(d.value)}</strong>
              </span>
            </div>
          );
        })}
      </div>
      <div className="mt-1 flex justify-between text-xs text-muted-foreground" aria-hidden>
        <span>{first?.label}</span>
        <span>{last?.label}</span>
      </div>
      <details className="mt-3 text-sm">
        <summary className="inline-flex min-h-11 cursor-pointer items-center font-medium text-primary">Show as table</summary>
        <div className="max-h-64 overflow-y-auto">
          <table className="w-full text-left tabular-nums">
            <caption className="sr-only">{title}, per day</caption>
            <thead>
              <tr className="text-muted-foreground">
                <th scope="col" className="py-1 font-medium">Day</th>
                <th scope="col" className="py-1 text-right font-medium">{title}</th>
              </tr>
            </thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.key} className="border-t border-border/60">
                  <th scope="row" className="py-1 font-normal">{d.label}</th>
                  <td className="py-1 text-right">{d.value == null ? "—" : format(d.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
