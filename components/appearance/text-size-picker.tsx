"use client";

import { RadioGroup } from "radix-ui";
import { useSyncExternalStore } from "react";

import {
  readTextSize,
  setTextSize,
  subscribeTextSize,
  TEXT_SIZE_LABELS,
  TEXT_SIZES,
  type TextSize,
} from "@/lib/text-size";
import { cn } from "@/lib/utils";

/** Sample "Aa" for each option, in px so the samples stay comparable. */
const SAMPLE: Record<TextSize, string> = {
  sm: "text-[15px]",
  md: "text-[17px]",
  lg: "text-[20px]",
  xl: "text-[23px]",
};

/** Small / Default / Large / Extra large. Saved on this device. */
export function TextSizePicker({ id = "text-size" }: { id?: string }) {
  const size = useSyncExternalStore(subscribeTextSize, readTextSize, () => "");

  return (
    <div>
      <p id={`${id}-label`} className="text-sm font-semibold text-heading">
        Text size
      </p>
      <RadioGroup.Root
        aria-labelledby={`${id}-label`}
        value={size}
        onValueChange={(v) => setTextSize(v as TextSize)}
        orientation="horizontal"
        className="mt-2.5 grid grid-cols-4 gap-1 rounded-xl border border-border bg-muted p-1"
      >
        {TEXT_SIZES.map((value) => (
          <RadioGroup.Item
            key={value}
            value={value}
            aria-label={TEXT_SIZE_LABELS[value]}
            className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg px-1 text-muted-foreground transition-colors hover:bg-card/60 hover:text-foreground data-[state=checked]:bg-card data-[state=checked]:text-primary data-[state=checked]:shadow-soft data-[state=checked]:ring-1 data-[state=checked]:ring-primary"
          >
            <span
              aria-hidden
              className={cn("font-serif leading-none font-semibold", SAMPLE[value])}
            >
              Aa
            </span>
            <span aria-hidden className="text-[0.6875rem] leading-tight font-medium">
              {TEXT_SIZE_LABELS[value]}
            </span>
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
    </div>
  );
}
