"use client";

import { CircleCheck, CircleHelp, CircleX, RotateCcw } from "lucide-react";
import { useId, useState } from "react";

import { Button } from "@/components/ui/button";
import type { CheckpointData } from "@/lib/content/cards";
import { cn } from "@/lib/utils";

const LETTERS = "ABCDEFGH";

/**
 * A practice question inside a lesson. Checkpoints are not graded, so the
 * answer is checked here in the browser (quiz questions never are).
 */
export function Checkpoint({ data }: { data: CheckpointData | null }) {
  const [chosen, setChosen] = useState<number | null>(null);
  const id = useId();

  if (!data) {
    return (
      <p className="my-6 rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
        This checkpoint could not be loaded.
      </p>
    );
  }

  const answered = chosen !== null;
  const right = answered && data.options[chosen].correct;

  return (
    <div
      role="group"
      aria-labelledby={`${id}-q`}
      className="my-6 rounded-xl border border-border bg-card p-5 shadow-soft md:p-6"
    >
      <p className="flex items-center gap-2 text-[0.8125rem] font-semibold tracking-wide text-primary uppercase">
        <CircleHelp aria-hidden className="size-4" strokeWidth={2.25} />
        Checkpoint
        <span className="font-medium tracking-normal text-muted-foreground normal-case">
          · practice, not graded
        </span>
      </p>
      <p
        id={`${id}-q`}
        className="mt-3 font-serif text-[1.125em] leading-snug font-semibold text-heading"
      >
        {data.question}
      </p>

      <ul className="mt-5 space-y-2.5">
        {data.options.map((option, i) => {
          const isChosen = chosen === i;
          const showRight = answered && option.correct;
          const showWrong = isChosen && !option.correct;
          return (
            <li key={i}>
              <button
                type="button"
                disabled={answered}
                aria-pressed={isChosen}
                onClick={() => setChosen(i)}
                className={cn(
                  "flex min-h-12 w-full items-start gap-3 rounded-lg border px-4 py-3 text-left text-[0.9375em] leading-snug transition-[border-color,background-color,transform] duration-200",
                  !answered &&
                    "border-border bg-background hover:border-primary/50 hover:bg-secondary/50 active:scale-[0.99]",
                  answered && !showRight && !showWrong && "border-border/60 bg-background opacity-70",
                  showRight && "border-valid bg-valid-soft text-valid-strong",
                  showWrong && "border-invalid bg-invalid-soft text-invalid-strong",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "mt-px grid size-6 shrink-0 place-items-center rounded-full border text-xs font-semibold",
                    showRight
                      ? "border-valid bg-valid text-background"
                      : showWrong
                        ? "border-invalid bg-invalid text-background"
                        : "border-border text-muted-foreground",
                  )}
                >
                  {showRight ? (
                    <CircleCheck className="size-4" strokeWidth={2.5} />
                  ) : showWrong ? (
                    <CircleX className="size-4" strokeWidth={2.5} />
                  ) : (
                    LETTERS[i]
                  )}
                </span>
                <span className="min-w-0 flex-1 pt-0.5">
                  {option.text}
                  {showRight ? <span className="sr-only"> (correct answer)</span> : null}
                  {showWrong ? <span className="sr-only"> (your answer, incorrect)</span> : null}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <div aria-live="polite">
        {answered ? (
          <div
            className={cn(
              "mt-5 animate-fade-in rounded-lg border-l-[3px] px-4 py-3.5",
              right ? "border-valid bg-valid-soft" : "border-invalid bg-invalid-soft",
            )}
          >
            <p
              className={cn(
                "flex items-center gap-2 font-semibold",
                right ? "text-valid-strong" : "text-invalid-strong",
              )}
            >
              {right ? (
                <CircleCheck aria-hidden className="size-5" />
              ) : (
                <CircleX aria-hidden className="size-5" />
              )}
              {right ? "Correct" : "Not quite"}
            </p>
            {data.explanation ? (
              <p className="mt-1.5 text-[0.9375em] leading-relaxed text-foreground/90">
                {data.explanation}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>

      {answered ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="mt-3 -ml-2 text-muted-foreground"
          onClick={() => setChosen(null)}
        >
          <RotateCcw aria-hidden />
          Try again
        </Button>
      ) : null}
    </div>
  );
}
