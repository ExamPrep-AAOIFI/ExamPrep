"use client";

import { Button } from "@/components/ui/button";
import { CARD_RATINGS, type CardRating } from "@/lib/practice/settings";

const LABELS: Record<CardRating, { label: string; hint: string }> = {
  again: { label: "Again", hint: "Tomorrow" },
  good: { label: "Good", hint: "Next box" },
  easy: { label: "Easy", hint: "Skip a box" },
};

/** Again / Good / Easy under a flipped card. */
export function CardRatings({ onRate, disabled }: { onRate: (r: CardRating) => void; disabled?: boolean }) {
  return (
    <div role="group" aria-label="How well did you know it?" className="grid grid-cols-3 gap-2">
      {CARD_RATINGS.map((r) => (
        <Button
          key={r}
          type="button"
          size="lg"
          variant={r === "good" ? "default" : "outline"}
          disabled={disabled}
          onClick={() => onRate(r)}
          className="h-auto min-h-14 flex-col gap-0 py-2"
        >
          <span>{LABELS[r].label}</span>
          <span className="text-xs font-normal opacity-80">{LABELS[r].hint}</span>
        </Button>
      ))}
    </div>
  );
}
