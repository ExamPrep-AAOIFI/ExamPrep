"use client";

import { cn } from "@/lib/utils";

/*
 * The one segmented control of the app: a rounded track with the chosen
 * option raised. With `panelId`, each option is a tab (role="tab") that
 * controls `${panelId(value)}`; without it the options are a tablist that
 * only switches a view on the same page.
 */

export type Segment<V extends string> = { value: V; label: React.ReactNode; id?: string };

export function SegmentedControl<V extends string>({
  label,
  options,
  value,
  onChange,
  panelId,
  className,
}: {
  /** For screen readers. */
  label: string;
  options: readonly Segment<V>[];
  value: V;
  onChange: (value: V) => void;
  panelId?: (value: V) => string;
  className?: string;
}) {
  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    const i = options.findIndex((o) => o.value === value);
    const step = event.key === "ArrowRight" ? 1 : -1;
    const next = options[(i + step + options.length) % options.length];
    event.preventDefault();
    onChange(next.value);
    const el = event.currentTarget.querySelector<HTMLButtonElement>(
      `[data-value="${CSS.escape(next.value)}"]`,
    );
    el?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cn(
        "grid auto-cols-fr grid-flow-col gap-1 rounded-full border border-hairline bg-muted p-1",
        className,
      )}
    >
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <button
            key={o.value}
            id={o.id}
            type="button"
            role="tab"
            data-value={o.value}
            aria-selected={selected}
            aria-controls={panelId?.(o.value)}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={cn(
              "min-h-11 min-w-0 rounded-full px-3 text-sm font-medium transition-[color,background-color,box-shadow] duration-200 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40",
              selected
                ? "bg-surface-raised text-heading shadow-soft"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
