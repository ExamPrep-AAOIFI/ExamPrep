"use client";

import { RadioGroup } from "radix-ui";
import { useState } from "react";

import { setDailyReviewSize } from "@/app/profile/actions";
import { SaveStatusText, useSavedValue } from "@/components/profile/use-saved-value";
import { Button } from "@/components/ui/button";
import { REVIEW_SIZES, type ReviewSize } from "@/lib/auth/profile-types";

/** Profile → Daily review: items a day, confirmed with "Save". */
export function ReviewSizeSection({ size, due }: { size: ReviewSize; due: number }) {
  const { value: saved, change, status, error } = useSavedValue<ReviewSize>(size, setDailyReviewSize);
  const [value, setValue] = useState<ReviewSize>(size);
  return (
    <div className="grid gap-4">
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <p id="review-size-label" className="text-sm font-semibold text-heading">
            Items a day
          </p>
          <SaveStatusText status={status} className="text-sm text-muted-foreground" />
        </div>
        <RadioGroup.Root
          aria-labelledby="review-size-label"
          value={String(value)}
          orientation="horizontal"
          onValueChange={(v) => setValue(Number(v) as ReviewSize)}
          className="mt-2.5 grid grid-cols-4 gap-1 rounded-full border border-hairline bg-muted p-1"
        >
          {REVIEW_SIZES.map((n) => (
            <RadioGroup.Item
              key={n}
              value={String(n)}
              aria-label={`${n} items`}
              className="min-h-12 rounded-full text-base font-semibold text-muted-foreground transition-colors hover:text-foreground data-[state=checked]:bg-surface-raised data-[state=checked]:text-primary data-[state=checked]:shadow-soft data-[state=checked]:ring-1 data-[state=checked]:ring-primary"
            >
              {n}
            </RadioGroup.Item>
          ))}
        </RadioGroup.Root>
        <Button
          size="lg"
          className="mt-3"
          disabled={value === saved || status === "saving"}
          onClick={() => change(value)}
        >
          {value === saved ? "Saved" : "Save"}
        </Button>
        {error ? (
          <p role="alert" className="mt-2 text-sm text-invalid-strong">
            {error}
          </p>
        ) : null}
      </div>
      <p className="text-[0.9375rem] leading-relaxed text-muted-foreground">
        The daily review mixes questions you got wrong in quizzes with flashcards that are due. {due} item
        {due === 1 ? " is" : "s are"} due today.
      </p>
    </div>
  );
}
