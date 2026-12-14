"use client";

import { RadioGroup } from "radix-ui";

/** One-tap choices for the welcome steps: large cards, one selected. */
export function ChoiceList<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T | null;
  options: { value: T; label: string; description?: string; icon?: React.ReactNode }[];
  onChange: (value: T) => void;
}) {
  return (
    <RadioGroup.Root
      aria-label={label}
      value={value ?? ""}
      onValueChange={(v) => onChange(v as T)}
      className="grid gap-3"
    >
      {options.map((o) => (
        <RadioGroup.Item
          key={o.value}
          value={o.value}
          className="flex min-h-16 items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-left transition-colors hover:border-primary/40 data-[state=checked]:border-primary data-[state=checked]:bg-secondary data-[state=checked]:ring-1 data-[state=checked]:ring-primary"
        >
          {o.icon ? <span className="shrink-0 text-primary [&_svg]:size-6">{o.icon}</span> : null}
          <span>
            <span className="block font-semibold text-heading">{o.label}</span>
            {o.description ? <span className="block text-sm text-muted-foreground">{o.description}</span> : null}
          </span>
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}
