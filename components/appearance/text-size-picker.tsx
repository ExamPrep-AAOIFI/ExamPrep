"use client";

import { RadioGroup } from "radix-ui";
import { useSyncExternalStore } from "react";

import {
  LESSON_SIZE_LABELS,
  LESSON_SIZES,
  readLessonSize,
  readTextSize,
  setLessonSize,
  setTextSize,
  subscribeLessonSize,
  subscribeTextSize,
  TEXT_SIZE_LABELS,
  TEXT_SIZES,
  type LessonSize,
  type TextSize,
} from "@/lib/text-size";
import { cn } from "@/lib/utils";

/** Sample "Aa" for each option, in px so the samples stay comparable. */
const SAMPLE: Record<TextSize, string> = {
  xs: "text-[13px]",
  sm: "text-[15px]",
  md: "text-[17px]",
  lg: "text-[20px]",
  xl: "text-[23px]",
};

/** Short labels, so five options fit side by side on a phone. */
const SHORT: Record<TextSize, string> = {
  xs: "XS",
  sm: "Small",
  md: "Default",
  lg: "Large",
  xl: "XL",
};

function SizeGroup<S extends TextSize>({
  id,
  title,
  hint,
  sizes,
  labels,
  value,
  onChange,
}: {
  id: string;
  title: string;
  hint: string;
  sizes: readonly S[];
  labels: Record<S, string>;
  value: string;
  onChange: (size: S) => void;
}) {
  return (
    <div>
      <p id={`${id}-label`} className="text-sm font-semibold text-heading">
        {title}
      </p>
      <p id={`${id}-hint`} className="mt-0.5 text-xs text-muted-foreground">
        {hint}
      </p>
      <RadioGroup.Root
        aria-labelledby={`${id}-label`}
        aria-describedby={`${id}-hint`}
        value={value}
        onValueChange={(v) => onChange(v as S)}
        orientation="horizontal"
        className="mt-2.5 grid grid-cols-5 gap-1 rounded-xl border border-border bg-muted p-1"
      >
        {sizes.map((size) => (
          <RadioGroup.Item
            key={size}
            value={size}
            aria-label={labels[size]}
            className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg px-0.5 text-muted-foreground transition-colors hover:bg-card/60 hover:text-foreground data-[state=checked]:bg-card data-[state=checked]:text-primary data-[state=checked]:shadow-soft data-[state=checked]:ring-1 data-[state=checked]:ring-primary"
          >
            <span aria-hidden className={cn("font-serif leading-none font-semibold", SAMPLE[size])}>
              Aa
            </span>
            <span aria-hidden className="text-[0.6875rem] leading-tight font-medium">
              {SHORT[size]}
            </span>
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
    </div>
  );
}

/** The size of all text in the app. Saved on this device. */
export function TextSizePicker({ id = "text-size" }: { id?: string }) {
  const size = useSyncExternalStore(subscribeTextSize, readTextSize, () => "");
  return (
    <SizeGroup
      id={id}
      title="App text size"
      hint="All text in the app. The two smaller sizes are for phones."
      sizes={TEXT_SIZES}
      labels={TEXT_SIZE_LABELS}
      value={size}
      onChange={setTextSize}
    />
  );
}

/** The size of lesson text only. Saved on this device. */
export function LessonSizePicker({ id = "lesson-size" }: { id?: string }) {
  const size = useSyncExternalStore(subscribeLessonSize, readLessonSize, () => "");
  return (
    <SizeGroup<LessonSize>
      id={id}
      title="Lesson text size"
      hint="Only the lesson text, on phones and tablets."
      sizes={LESSON_SIZES}
      labels={LESSON_SIZE_LABELS}
      value={size}
      onChange={setLessonSize}
    />
  );
}
