"use client";

import { ArrowLeft, ArrowRight, Check, CloudOff, Flag, LayoutGrid, LoaderCircle, Timer } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";

import { saveMockAnswerAction, submitMock } from "@/app/practice/mock/actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { MOCK_TIMER_WARNING_SECONDS } from "@/lib/exam/settings";
import type { QuizQuestionView } from "@/lib/learning/types";
import { cn } from "@/lib/utils";
import { recoverFromStaleBuild } from "@/lib/offline/stale-build";

const TYPE_LABELS: Record<QuizQuestionView["type"], string> = {
  true_false: "True or false",
  mcq: "Multiple choice",
  which_clause: "Which clause?",
  scenario: "Scenario",
};

type SaveState = "saved" | "saving" | "failed";

function clock(totalSeconds: number) {
  const s = Math.max(0, Math.ceil(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

/**
 * The mock exam: one question at a time, A–D labels, a navigator, flags
 * and a timer. Every answer and flag is saved to the server straight away;
 * nothing here knows the correct answers, and there is no feedback until
 * the results. When the timer reaches zero the exam is submitted; the
 * server's clock is what counts (late answers are refused there).
 */
export function MockExamPlayer({
  attemptId,
  questions,
  initialAnswers,
  initialFlags,
  deadline,
  serverNow,
}: {
  attemptId: string;
  questions: QuizQuestionView[];
  initialAnswers: (number | null)[];
  initialFlags: boolean[];
  /** Deadline in ms since the epoch, or null for no time limit. */
  deadline: number | null;
  /** The server's clock when the page was made, to correct the device clock. */
  serverNow: number;
}) {
  const [answers, setAnswers] = useState(initialAnswers);
  const [flags, setFlags] = useState(initialFlags);
  const [saves, setSaves] = useState<SaveState[]>(() => questions.map(() => "saved"));
  const [index, setIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [navOpen, setNavOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const submitting = useRef(false);
  const autoSubmitted = useRef(false);
  const inFlight = useRef(new Map<number, Promise<unknown>>());
  const version = useRef<number[]>(questions.map(() => 0));

  // Device clock → server clock.
  const [offset] = useState(() => serverNow - Date.now());
  const [left, setLeft] = useState<number | null>(() => (deadline ? (deadline - serverNow) / 1000 : null));

  const submit = useCallback(
    (auto: boolean) => {
      if (submitting.current) return;
      submitting.current = true;
      setConfirmOpen(false);
      startTransition(async () => {
        // Let answers already on their way arrive first.
        await Promise.allSettled([...inFlight.current.values()]);
        const result = await submitMock(attemptId, auto);
        submitting.current = false;
        if (result?.message) setError(result.message);
      });
    },
    [attemptId],
  );

  useEffect(() => {
    if (!deadline) return;
    const tick = () => {
      const seconds = (deadline - (Date.now() + offset)) / 1000;
      setLeft(seconds);
      // Once: after a failed auto-submit the student can use "Finish exam".
      if (seconds <= 0 && !autoSubmitted.current) {
        autoSubmitted.current = true;
        submit(true);
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [deadline, offset, submit]);

  function save(position: number, answer: number | null, flagged: boolean) {
    const v = ++version.current[position];
    setSaves((s) => s.map((x, i) => (i === position ? "saving" : x)));
    const p = saveMockAnswerAction(attemptId, position, answer, flagged)
      .then((result) => {
        if (version.current[position] !== v) return;
        if (result.ok) {
          setSaves((s) => s.map((x, i) => (i === position ? "saved" : x)));
          return;
        }
        setSaves((s) => s.map((x, i) => (i === position ? "failed" : x)));
        setError(result.message);
        if (result.ended) submit(true);
      })
      .catch((error: unknown) => {
        if (recoverFromStaleBuild(error)) return;
        if (version.current[position] !== v) return;
        setSaves((s) => s.map((x, i) => (i === position ? "failed" : x)));
        setError("Your answer wasn't saved. Check your connection and try again.");
      })
      .finally(() => {
        if (inFlight.current.get(position) === p) inFlight.current.delete(position);
      });
    inFlight.current.set(position, p);
  }

  function choose(option: number) {
    if (pending) return;
    const next = answers.map((a, i) => (i === index ? option : a));
    setAnswers(next);
    setError(null);
    save(index, option, flags[index]);
  }

  function toggleFlag() {
    if (pending) return;
    const flagged = !flags[index];
    setFlags(flags.map((f, i) => (i === index ? flagged : f)));
    save(index, answers[index], flagged);
  }

  function retryFailed() {
    setError(null);
    saves.forEach((s, i) => {
      if (s === "failed") save(i, answers[i], flags[i]);
    });
  }

  const question = questions[index];
  const answered = answers.filter((a) => a !== null).length;
  const unanswered = questions.length - answered;
  const flaggedCount = flags.filter(Boolean).length;
  const failed = saves.filter((s) => s === "failed").length;
  const saving = saves.some((s) => s === "saving");
  const last = index === questions.length - 1;
  const lettered = question.type !== "true_false";
  const warning = left !== null && left <= MOCK_TIMER_WARNING_SECONDS;

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="text-sm font-semibold text-primary">
          Question {index + 1} of {questions.length}
        </span>
        <span className="flex-1" />
        {left !== null ? (
          <span
            role="timer"
            aria-label={`Time left ${clock(left)}`}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold tabular-nums",
              warning ? "border-warning bg-warning-soft text-warning-strong" : "border-border text-foreground",
            )}
          >
            <Timer aria-hidden className="size-4" />
            {clock(left)}
          </span>
        ) : null}
        <Button variant="outline" size="sm" className="min-h-11" onClick={() => setNavOpen(true)}>
          <LayoutGrid aria-hidden />
          {answered}/{questions.length}
          <span className="sr-only"> answered. Open the question navigator</span>
        </Button>
      </div>

      <fieldset key={index} className="mt-6 animate-fade-in">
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
            const letter = String.fromCharCode(65 + i);
            return (
              <button
                key={i}
                type="button"
                role="radio"
                aria-checked={checked}
                disabled={pending}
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
                    checked ? "border-primary bg-primary text-primary-foreground" : "border-input text-muted-foreground",
                  )}
                >
                  {lettered ? letter : checked ? <Check className="size-3.5" /> : null}
                </span>
                <span className="min-w-0 flex-1">
                  {lettered ? <span className="sr-only">{`Option ${letter}: `}</span> : null}
                  {text}
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button
          variant="outline"
          size="lg"
          aria-pressed={flags[index]}
          onClick={toggleFlag}
          disabled={pending}
          className={cn(flags[index] && "border-gold bg-gold-soft text-gold-strong hover:bg-gold-soft")}
        >
          <Flag aria-hidden className={cn(flags[index] && "fill-current")} />
          {flags[index] ? "Flagged for review" : "Flag for review"}
        </Button>
        <span className="text-sm text-muted-foreground" aria-live="polite">
          {saves[index] === "saving" ? (
            <span className="inline-flex items-center gap-1.5">
              <LoaderCircle aria-hidden className="size-4 animate-spin" />
              Saving…
            </span>
          ) : saves[index] === "failed" ? (
            <span className="inline-flex items-center gap-1.5 text-warning-strong">
              <CloudOff aria-hidden className="size-4" />
              Not saved
            </span>
          ) : answers[index] !== null ? (
            "Saved"
          ) : null}
        </span>
      </div>

      {error ? (
        <div role="alert" className="mt-6 rounded-lg border border-warning bg-warning-soft px-4 py-3 text-warning-strong">
          <p>{error}</p>
          {failed > 0 && !pending ? (
            <Button variant="outline" size="sm" className="mt-2 min-h-11" onClick={retryFailed}>
              Try saving again
            </Button>
          ) : null}
        </div>
      ) : null}

      <div className="flex-1" />
      <nav
        aria-label="Questions"
        data-bottom-bar=""
        className="sticky bottom-0 z-20 -mx-4 mt-10 border-t border-border/70 bg-background/90 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md sm:-mx-6 sm:px-6 md:mx-0 md:rounded-t-xl md:border-x md:px-4"
      >
        <div className="flex items-center gap-3">
          <Button variant="outline" size="lg" disabled={index === 0 || pending} onClick={() => setIndex(index - 1)} className="min-w-24">
            <ArrowLeft aria-hidden />
            Back
          </Button>
          <span className="min-w-0 flex-1" />
          {last ? null : (
            <Button variant="outline" size="lg" onClick={() => setConfirmOpen(true)} disabled={pending} className="hidden sm:inline-flex">
              Finish
            </Button>
          )}
          {last ? (
            <Button size="lg" onClick={() => setConfirmOpen(true)} disabled={pending} className="min-w-24">
              {pending ? "Submitting…" : "Finish exam"}
            </Button>
          ) : (
            <Button size="lg" onClick={() => setIndex(index + 1)} className="min-w-24">
              Next
              <ArrowRight aria-hidden />
            </Button>
          )}
        </div>
      </nav>

      <Dialog open={navOpen} onOpenChange={setNavOpen}>
        <DialogContent>
          <DialogTitle>Questions</DialogTitle>
          <DialogDescription>
            {answered} answered · {unanswered} unanswered · {flaggedCount} flagged
          </DialogDescription>
          <ol className="mt-4 grid grid-cols-5 gap-2 sm:grid-cols-8">
            {questions.map((_, i) => {
              const isAnswered = answers[i] !== null;
              const state = `${isAnswered ? "answered" : "unanswered"}${flags[i] ? ", flagged" : ""}${saves[i] === "failed" ? ", not saved" : ""}`;
              return (
                <li key={i}>
                  <button
                    type="button"
                    aria-label={`Question ${i + 1}, ${state}`}
                    aria-current={i === index ? "step" : undefined}
                    onClick={() => {
                      setIndex(i);
                      setNavOpen(false);
                    }}
                    className={cn(
                      "relative grid h-11 w-full place-items-center rounded-lg border text-sm font-semibold tabular-nums",
                      isAnswered ? "border-primary bg-secondary text-secondary-foreground" : "border-border bg-card text-muted-foreground",
                      i === index && "ring-2 ring-primary ring-offset-1 ring-offset-popover",
                    )}
                  >
                    {i + 1}
                    {flags[i] ? (
                      <Flag aria-hidden className="absolute top-0.5 right-0.5 size-3 fill-gold-strong text-gold-strong" />
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ol>
          <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <li className="inline-flex items-center gap-1.5">
              <span aria-hidden className="size-3 rounded border border-primary bg-secondary" /> Answered
            </li>
            <li className="inline-flex items-center gap-1.5">
              <span aria-hidden className="size-3 rounded border border-border bg-card" /> Unanswered
            </li>
            <li className="inline-flex items-center gap-1.5">
              <Flag aria-hidden className="size-3 fill-gold-strong text-gold-strong" /> Flagged
            </li>
          </ul>
          <Button
            size="lg"
            className="mt-5 w-full"
            onClick={() => {
              setNavOpen(false);
              setConfirmOpen(true);
            }}
          >
            Finish exam
          </Button>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent data-hold-updates="">
          <DialogTitle>Finish the exam?</DialogTitle>
          <DialogDescription>
            {unanswered > 0
              ? `${unanswered} question${unanswered === 1 ? " is" : "s are"} unanswered and will count as wrong. `
              : "Every question is answered. "}
            {flaggedCount > 0 ? `${flaggedCount} flagged for review. ` : ""}
            You can&apos;t change your answers afterwards.
          </DialogDescription>
          {saving || failed > 0 ? (
            <p className="mt-3 text-sm text-warning-strong">
              {failed > 0 ? "Some answers aren't saved yet; only saved answers count." : "Saving your last answer…"}
            </p>
          ) : null}
          <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button variant="outline" size="lg" onClick={() => setConfirmOpen(false)}>
              Keep going
            </Button>
            <Button size="lg" onClick={() => submit(false)} disabled={pending}>
              {pending ? "Submitting…" : "Finish and see results"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
