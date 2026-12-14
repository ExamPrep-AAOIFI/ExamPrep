"use client";

import { ArrowRight, Check, Timer, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";

import { answerRunQuestion, finishRun } from "@/app/challenge/actions";
import { ClauseChip } from "@/components/study/clause-chip";
import { Button } from "@/components/ui/button";
import type { QuizQuestionView } from "@/lib/learning/types";
import { cn } from "@/lib/utils";
import { recoverFromStaleBuild } from "@/lib/offline/stale-build";

type Feedback = {
  chosen: number;
  correct: boolean;
  correctIndex: number | null;
  points: number;
  explanation?: string;
  clause?: string;
};

/**
 * A daily challenge or speed round: one question at a time, graded on the
 * server. The daily challenge shows why after each answer; the speed round
 * flashes right or wrong and moves straight on, against the clock.
 */
export function RunPlayer({
  runId,
  kind,
  total,
  initial,
  initialTotals,
  deadline,
  serverNow,
}: {
  runId: string;
  kind: "daily" | "speed";
  total: number;
  initial: { position: number; question: QuizQuestionView };
  initialTotals: { correct: number; points: number };
  deadline: number | null;
  serverNow: number;
}) {
  const [current, setCurrent] = useState(initial);
  const [totals, setTotals] = useState(initialTotals);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [next, setNext] = useState<typeof initial | null>(null);
  const [error, setError] = useState<string | null>(null);
  // The option tapped, shown at once while the server checks it.
  const [picked, setPicked] = useState<number | null>(null);
  const [pending, startTransition] = useTransition();
  const [offset] = useState(() => serverNow - Date.now());
  const [left, setLeft] = useState<number | null>(() => (deadline ? (deadline - serverNow) / 1000 : null));
  const finishing = useRef(false);
  const speed = kind === "speed";

  const finish = useCallback(() => {
    if (finishing.current) return;
    finishing.current = true;
    startTransition(async () => {
      await finishRun(runId);
    });
  }, [runId]);

  useEffect(() => {
    if (!deadline) return;
    const tick = () => {
      const s = (deadline - (Date.now() + offset)) / 1000;
      setLeft(s);
      if (s <= 0) finish();
    };
    tick();
    const t = window.setInterval(tick, 250);
    return () => window.clearInterval(t);
  }, [deadline, offset, finish]);

  function choose(display: number) {
    if (pending || feedback || picked !== null || finishing.current) return;
    setError(null);
    setPicked(display);
    startTransition(async () => {
      let result: Awaited<ReturnType<typeof answerRunQuestion>>;
      try {
        result = await answerRunQuestion(runId, current.position, display);
      } catch (error) {
        if (!recoverFromStaleBuild(error)) {
          setPicked(null);
          setError("Your answer couldn't be sent. Check your connection and try again.");
        }
        return;
      }
      if (!result.ok) {
        setError(result.message);
        setPicked(null);
        if (result.ended) finish();
        return;
      }
      setTotals({ correct: result.totals.correct, points: result.totals.points });
      const fb: Feedback = {
        chosen: display,
        correct: result.correct,
        correctIndex: result.correctIndex,
        points: result.points,
        explanation: result.explanation,
        clause: result.clause,
      };
      if (speed && result.next) {
        // A short flash, then the next question.
        setFeedback(fb);
        window.setTimeout(() => {
          setFeedback(null);
          setPicked(null);
          setCurrent(result.next!);
        }, 450);
        return;
      }
      setFeedback(fb);
      setNext(result.next);
      if (speed) finish(); // Every question answered before the time ran out.
    });
  }

  function goOn() {
    if (!next) return finish();
    setCurrent(next);
    setNext(null);
    setFeedback(null);
    setPicked(null);
  }

  const q = current.question;
  const lettered = q.type !== "true_false";

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex items-center gap-3">
        <span className="text-sm font-semibold text-primary">
          {speed ? `Question ${current.position + 1}` : `Question ${current.position + 1} of ${total}`}
        </span>
        <span className="flex-1" />
        <span className="text-sm font-semibold tabular-nums" aria-live="polite">
          {totals.points} points
        </span>
        {left !== null ? (
          <span
            role="timer"
            aria-label={`${Math.max(0, Math.ceil(left))} seconds left`}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold tabular-nums",
              left <= 10 ? "border-warning bg-warning-soft text-warning-strong" : "border-border",
            )}
          >
            <Timer aria-hidden className="size-4" />
            {Math.max(0, Math.ceil(left))}s
          </span>
        ) : null}
      </div>
      {left !== null && deadline ? (
        <div aria-hidden className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-200 ease-linear"
            style={{ width: `${Math.max(0, Math.min(100, (left / ((deadline - serverNow) / 1000)) * 100))}%` }}
          />
        </div>
      ) : (
        <ol aria-hidden className="mt-3 flex gap-1">
          {Array.from({ length: total }, (_, i) => (
            <li key={i} className={cn("h-1.5 flex-1 rounded-full", i < current.position + (feedback ? 1 : 0) ? "bg-gold" : i === current.position ? "bg-primary" : "bg-border")} />
          ))}
        </ol>
      )}

      <fieldset key={current.position} className="mt-6 animate-fade-in">
        <legend className="block w-full font-serif text-[1.375rem] leading-snug font-semibold text-heading md:text-2xl">
          {q.prompt}
        </legend>
        <div role="radiogroup" aria-label="Options" className="mt-6 grid gap-3">
          {q.options.map((text, i) => {
            const isChosen = feedback ? feedback.chosen === i : picked === i;
            const isAnswer = feedback?.correctIndex === i;
            return (
              <button
                key={i}
                type="button"
                role="radio"
                aria-checked={isChosen}
                disabled={pending || !!feedback || picked !== null}
                onClick={() => choose(i)}
                className={cn(
                  "flex min-h-14 w-full items-start gap-3 rounded-xl border px-4 py-3.5 text-left text-[1.0625rem] leading-snug transition-colors duration-150",
                  feedback
                    ? isAnswer
                      ? "border-valid bg-valid-soft text-valid-strong"
                      : isChosen
                        ? "border-invalid bg-invalid-soft text-invalid-strong"
                        : "border-border bg-card text-muted-foreground"
                    : isChosen
                      ? "border-primary bg-secondary ring-1 ring-primary"
                      : "border-border bg-card hover:border-primary/40",
                )}
              >
                <span aria-hidden className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border border-current/40 text-xs font-semibold">
                  {feedback && isAnswer ? <Check className="size-3.5" /> : feedback && isChosen ? <X className="size-3.5" /> : lettered ? String.fromCharCode(65 + i) : null}
                </span>
                <span className="min-w-0 flex-1">
                  {lettered ? <span className="sr-only">{`Option ${String.fromCharCode(65 + i)}: `}</span> : null}
                  {text}
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <p className="sr-only" aria-live="assertive">
        {feedback ? (feedback.correct ? `Correct, ${feedback.points} points` : "Not correct") : ""}
      </p>

      {feedback && !speed ? (
        <div className="mt-5 animate-fade-in rounded-lg border border-gold bg-gold-soft px-4 py-3 text-[0.9375rem] leading-relaxed">
          <p className={cn("font-semibold", feedback.correct ? "text-valid-strong" : "text-invalid-strong")}>
            {feedback.correct ? `Correct · +${feedback.points} points` : "Not this time"}
          </p>
          {feedback.explanation ? <p className="mt-1">{feedback.explanation}</p> : null}
          {feedback.clause ? (
            <p className="mt-2 flex flex-wrap items-center gap-1.5 text-sm text-gold-strong">
              <span className="font-semibold">Clause</span>
              {feedback.clause.split(/[,;]/).map((c) => c.trim()).filter(Boolean).map((c) => (
                <ClauseChip key={c} clause={c} />
              ))}
            </p>
          ) : null}
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="mt-5 rounded-lg border border-warning bg-warning-soft px-4 py-3 text-warning-strong">
          {error}
        </p>
      ) : null}

      <div className="flex-1" />
      {!speed ? (
        <nav
          aria-label="Challenge"
          data-bottom-bar=""
          className="sticky bottom-0 z-20 -mx-4 mt-10 border-t border-border/70 bg-background/90 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md sm:-mx-6 sm:px-6 md:mx-0 md:rounded-t-xl md:border-x md:px-4"
        >
          <div className="flex justify-end">
            <Button size="lg" onClick={goOn} disabled={!feedback || pending} className="min-w-32">
              {next || !feedback ? "Next" : "See results"}
              <ArrowRight aria-hidden />
            </Button>
          </div>
        </nav>
      ) : null}
    </div>
  );
}
