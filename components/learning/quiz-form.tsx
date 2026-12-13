"use client";

import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";

import { submitQuiz } from "@/app/standards/[standard]/lessons/[lesson]/quiz/actions";
import { Button } from "@/components/ui/button";
import type { QuizQuestionView } from "@/lib/learning/types";
import { cn } from "@/lib/utils";

const TYPE_LABELS: Record<QuizQuestionView["type"], string> = {
  true_false: "True or false",
  mcq: "Multiple choice",
  which_clause: "Which clause?",
  scenario: "Scenario",
};

/**
 * One question at a time. Answers stay in the browser (and in
 * sessionStorage, so a reload keeps them) until the student submits; the
 * server grades them. Nothing here knows the correct answers.
 */
export function QuizForm({
  attemptId,
  questions,
  submit: submitAnswers = submitQuiz,
}: {
  attemptId: string;
  questions: QuizQuestionView[];
  /** The Server Function that grades the answers (default: a lesson quiz). */
  submit?: (attemptId: string, answers: number[]) => Promise<{ message: string } | undefined>;
}) {
  const storageKey = `studyhub:quiz:${attemptId}`;
  const [answers, setAnswers] = useState<(number | null)[]>(() =>
    questions.map(() => null),
  );
  const [index, setIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const submitting = useRef(false);

  // Restore answers after a reload (after hydration, so markup matches).
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
      if (Array.isArray(saved) && saved.length === questions.length) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- reads storage once, after hydration
        setAnswers(saved);
      }
    } catch {
      // Nothing saved, or storage is blocked.
    }
  }, [storageKey, questions.length]);

  function choose(option: number) {
    const next = answers.map((a, i) => (i === index ? option : a));
    setAnswers(next);
    setError(null);
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Storage is blocked: answers last until the page is closed.
    }
  }

  const question = questions[index];
  const answered = answers.filter((a) => a !== null).length;
  const last = index === questions.length - 1;
  const firstUnanswered = answers.findIndex((a) => a === null);

  function submit() {
    // A second tap in the same frame, before `pending` re-renders.
    if (submitting.current) return;
    if (firstUnanswered >= 0) {
      setIndex(firstUnanswered);
      setError("Please answer every question before submitting.");
      return;
    }
    submitting.current = true;
    startTransition(async () => {
      const result = await submitAnswers(attemptId, answers as number[]);
      // On success we leave the page (redirect); on an error, allow a retry.
      submitting.current = false;
      if (result?.message) setError(result.message);
      else {
        try {
          sessionStorage.removeItem(storageKey);
        } catch {}
      }
    });
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span className="font-semibold text-primary">
            Question {index + 1} of {questions.length}
          </span>
          <span className="tabular-nums">{answered} answered</span>
        </div>
        <ol aria-hidden className="flex gap-1">
          {questions.map((_, i) => (
            <li
              key={i}
              className={cn(
                "h-1.5 flex-1 rounded-full transition-colors duration-200",
                i === index ? "bg-primary" : answers[i] !== null ? "bg-gold" : "bg-border",
              )}
            />
          ))}
        </ol>
      </div>

      <fieldset key={index} className="mt-8 animate-fade-in">
        <legend className="block w-full">
          <span className="block text-xs font-semibold tracking-[0.1em] text-gold-strong uppercase">
            {TYPE_LABELS[question.type]}
          </span>
          <span className="mt-2 block font-serif text-[1.375rem] leading-snug font-semibold text-heading md:text-2xl">
            {question.prompt}
          </span>
        </legend>
        <div role="radiogroup" aria-label="Options" className="mt-6 grid gap-3">
          {question.options.map((text, i) => {
            const checked = answers[index] === i;
            return (
              <button
                key={i}
                type="button"
                role="radio"
                aria-checked={checked}
                onClick={() => choose(i)}
                className={cn(
                  "flex min-h-14 w-full items-start gap-3 rounded-xl border px-4 py-3.5 text-left text-[1.0625rem] leading-snug transition-[border-color,background-color] duration-150",
                  checked
                    ? "border-primary bg-secondary text-secondary-foreground ring-1 ring-primary"
                    : "border-border bg-card hover:border-primary/40",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border text-xs font-semibold",
                    checked
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-input text-muted-foreground",
                  )}
                >
                  {checked ? <Check className="size-3.5" /> : String.fromCharCode(65 + i)}
                </span>
                <span className="min-w-0 flex-1">{text}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      {error ? (
        <p role="alert" className="mt-6 rounded-lg border border-warning bg-warning-soft px-4 py-3 text-warning-strong">
          {error}
        </p>
      ) : null}

      <div className="flex-1" />
      <nav
        aria-label="Questions"
        data-bottom-bar=""
        className="sticky bottom-0 z-20 -mx-4 mt-10 border-t border-border/70 bg-background/90 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md sm:-mx-6 sm:px-6 md:mx-0 md:rounded-t-xl md:border-x md:px-4"
      >
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="lg"
            disabled={index === 0 || pending}
            onClick={() => setIndex(index - 1)}
            className="min-w-28"
          >
            <ArrowLeft aria-hidden />
            Back
          </Button>
          <span className="min-w-0 flex-1" />
          {last ? (
            <Button size="lg" onClick={submit} disabled={pending} className="min-w-28">
              {pending ? "Grading…" : "Submit answers"}
            </Button>
          ) : (
            <Button size="lg" onClick={() => setIndex(index + 1)} className="min-w-28">
              Next
              <ArrowRight aria-hidden />
            </Button>
          )}
        </div>
      </nav>
    </div>
  );
}
