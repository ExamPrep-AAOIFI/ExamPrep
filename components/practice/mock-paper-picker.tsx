"use client";

import { Check, Play, Shuffle } from "lucide-react";
import { useActionState, useState } from "react";

import { startMock, type StartMockState } from "@/app/practice/mock/actions";
import { StartQuizButton } from "@/components/learning/start-quiz-button";
import { cn } from "@/lib/utils";

export type PaperSummary = {
  paper: number;
  /** Questions in the paper; 0 = still being written. */
  questions: number;
  /** Best score in %, or null if never finished. */
  best: number | null;
};

/**
 * Mock 1 … Mock 10 and "Mixed": pick one, then start. Each paper always has
 * the same questions and can be taken as often as the student likes; Mixed
 * draws fresh questions from every bank.
 */
export function MockPaperPicker({ papers, mixedQuestions }: { papers: PaperSummary[]; mixedQuestions: number }) {
  const ready = papers.filter((p) => p.questions > 0);
  const first = ready.find((p) => p.best === null) ?? ready[0];
  const [choice, setChoice] = useState<number | "mixed">(first ? first.paper : "mixed");
  const [state, action] = useActionState<StartMockState, FormData>(startMock, {});
  const chosen = choice === "mixed" ? null : papers.find((p) => p.paper === choice);

  return (
    <form action={action}>
      <fieldset>
        <legend className="sr-only">Choose a mock exam</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {papers.map((p) => {
            const disabled = p.questions === 0;
            const selected = choice === p.paper;
            return (
              <label
                key={p.paper}
                className={cn(
                  "flex min-h-14 cursor-pointer flex-col justify-center rounded-lg border px-3 py-2 transition-colors",
                  selected ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border bg-card",
                  disabled && "cursor-not-allowed opacity-55",
                )}
              >
                <input
                  type="radio"
                  name="paper"
                  value={p.paper}
                  checked={selected}
                  disabled={disabled}
                  onChange={() => setChoice(p.paper)}
                  className="sr-only"
                />
                <span className="flex items-center gap-1.5 font-semibold">
                  Mock {p.paper}
                  {p.best !== null ? <Check aria-label="Taken" className="size-4 text-valid-strong" /> : null}
                </span>
                <span className="text-sm text-muted-foreground">
                  {disabled ? "Being written" : p.best !== null ? `Best ${p.best}%` : `${p.questions} questions`}
                </span>
              </label>
            );
          })}
          <label
            className={cn(
              "flex min-h-14 cursor-pointer flex-col justify-center rounded-lg border px-3 py-2 transition-colors",
              choice === "mixed" ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border bg-card",
              mixedQuestions === 0 && "cursor-not-allowed opacity-55",
            )}
          >
            <input
              type="radio"
              name="paper"
              value=""
              checked={choice === "mixed"}
              disabled={mixedQuestions === 0}
              onChange={() => setChoice("mixed")}
              className="sr-only"
            />
            <span className="flex items-center gap-1.5 font-semibold">
              <Shuffle aria-hidden className="size-4" />
              Mixed
            </span>
            <span className="text-sm text-muted-foreground">New questions each time</span>
          </label>
        </div>
      </fieldset>
      <div className="mt-5 flex flex-col items-start gap-3">
        <StartQuizButton>
          <Play aria-hidden />
          {chosen ? `Start Mock ${chosen.paper}` : "Start a mixed mock"}
        </StartQuizButton>
        {state.error ? (
          <p role="alert" className="rounded-lg border border-warning bg-warning-soft px-4 py-3 text-warning-strong">
            {state.error}
          </p>
        ) : null}
      </div>
    </form>
  );
}
