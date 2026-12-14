"use client";

import { ArrowLeft } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * The top of a welcome or onboarding step: a round back button, "n / N",
 * gold segments for progress, and "Skip for now" where a step may be
 * skipped.
 */
export function StepHeader({
  index,
  total,
  onBack,
  onSkip,
}: {
  /** 0-based. */
  index: number;
  total: number;
  onBack?: () => void;
  onSkip?: () => void;
}) {
  return (
    <div>
      <div className="flex min-h-11 items-center gap-3">
        {onBack ? (
          <Button variant="outline" size="icon" aria-label="Back" onClick={onBack}>
            <ArrowLeft aria-hidden />
          </Button>
        ) : (
          <span aria-hidden className="size-11" />
        )}
        <p className="flex-1 text-center text-sm font-medium text-muted-foreground tabular-nums">
          <span className="sr-only">Step </span>
          {index + 1}
          <span aria-hidden> / </span>
          <span className="sr-only"> of </span>
          {total}
        </p>
        {onSkip ? (
          <Button variant="ghost" size="sm" onClick={onSkip} className="-mr-2 text-muted-foreground">
            Skip for now
          </Button>
        ) : (
          <span aria-hidden className="size-11" />
        )}
      </div>
      <div aria-hidden className="mt-3 flex gap-1.5">
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className={cn("h-1 flex-1 rounded-full transition-colors duration-300", i <= index ? "bg-gold" : "bg-border")}
          />
        ))}
      </div>
    </div>
  );
}
