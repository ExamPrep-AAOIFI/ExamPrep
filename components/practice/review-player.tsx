"use client";

import { ArrowRight, BookOpen, Check, X } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";

import { answerReviewQuestion, rateCard } from "@/app/practice/actions";
import { ClauseChip } from "@/components/study/clause-chip";
import { Button } from "@/components/ui/button";
import { practiceRoutes } from "@/lib/practice/routes";
import type { ReviewCard, ReviewFeedback } from "@/lib/practice/review";
import type { CardRating } from "@/lib/practice/settings";
import { cn } from "@/lib/utils";

import { CardRatings } from "./card-ratings";
import { Flashcard } from "./flashcard";

const TYPE_LABELS = {
  true_false: "True or false",
  mcq: "Multiple choice",
  which_clause: "Which clause?",
  scenario: "Scenario",
} as const;

function nextReview(dueOn: string) {
  const days = Math.round((Date.parse(`${dueOn}T00:00:00Z`) - Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`)) / 86_400_000);
  if (days <= 1) return "Next review tomorrow";
  return `Next review in ${days} days`;
}

/**
 * Today's review, one item at a time. A question is graded on the server
 * when an option is tapped; only then do the explanation, why notes,
 * clause and the lesson link arrive. A term is a flashcard rated Again /
 * Good / Easy.
 */
export function ReviewPlayer({
  items: initial,
  mode = "due",
}: {
  items: ReviewCard[];
  /** "mistakes": My mistakes (a question leaves after two right answers in a row). */
  mode?: "due" | "mistakes";
}) {
  // The session is fixed when it opens: a re-render after an answer (the
  // server refreshes Practice) must not change the list under the student.
  const [items] = useState(initial);
  const [index, setIndex] = useState(0);
  const [feedback, setFeedback] = useState<ReviewFeedback | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [right, setRight] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const item = items[index];

  function next() {
    setFeedback(null);
    setFlipped(false);
    setError(null);
    setIndex((i) => i + 1);
  }

  function answer(display: number) {
    if (pending || feedback || item.kind !== "question") return;
    setError(null);
    startTransition(async () => {
      const result = await answerReviewQuestion(item.key, display);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setFeedback(result.feedback);
      if (result.feedback.correct) setRight((r) => r + 1);
    });
  }

  function rate(rating: CardRating) {
    if (item.kind !== "term") return;
    setError(null);
    startTransition(async () => {
      const result = await rateCard(item.key, rating);
      if (!result.ok) {
        setError(result.message ?? "Your rating could not be saved.");
        return;
      }
      if (rating !== "again") setRight((r) => r + 1);
      next();
    });
  }

  if (!item) {
    return (
      <div className="surface p-6 text-center md:p-8" role="status">
        <span className="mx-auto grid size-12 place-items-center rounded-full bg-valid-soft text-valid-strong">
          <Check aria-hidden className="size-6" />
        </span>
        <h2 className="mt-4 text-2xl font-semibold">{mode === "mistakes" ? "Round done" : "Review done"}</h2>
        <p className="mt-2 text-muted-foreground">
          {right} of {items.length} right.{" "}
          {mode === "mistakes"
            ? "A question leaves My mistakes after two right answers in a row."
            : "Each item comes back when it is due."}
        </p>
        <Button asChild size="lg" className="mt-6">
          <Link href={practiceRoutes.home}>Back to Practice</Link>
        </Button>
        {mode === "due" ? (
          <div className="mt-4 flex flex-col items-center gap-1 text-sm">
            <Link href={practiceRoutes.mistakes} className="inline-flex min-h-11 items-center px-2 font-medium text-primary underline-offset-4 hover:underline">
              Practise my mistakes
            </Link>
            <Link href={practiceRoutes.flashcards("browse")} className="inline-flex min-h-11 items-center px-2 font-medium text-primary underline-offset-4 hover:underline">
              Browse all flashcards
            </Link>
          </div>
        ) : null}
      </div>
    );
  }

  const label = `Item ${index + 1} of ${items.length}`;
  return (
    <div>
      <div className="mb-3 flex items-center justify-between text-sm text-muted-foreground">
        <span className="font-semibold text-primary">{label}</span>
        <span>{item.kind === "question" ? "Question" : "Flashcard"}</span>
      </div>
      <ol aria-hidden className="mb-6 flex gap-1">
        {items.map((_, i) => (
          <li key={i} className={cn("h-1.5 flex-1 rounded-full", i < index ? "bg-gold" : i === index ? "bg-primary" : "bg-border")} />
        ))}
      </ol>

      {item.kind === "question" ? (
        <div key={item.key} className="animate-fade-in">
          <p className="text-xs font-semibold tracking-[0.1em] text-gold-strong uppercase">{TYPE_LABELS[item.view.type]}</p>
          <h2 className="mt-2 font-serif text-[1.375rem] leading-snug font-semibold text-heading md:text-2xl">{item.view.prompt}</h2>
          <div role="group" aria-label="Options" className="mt-6 grid gap-3">
            {item.view.options.map((text, i) => {
              const isAnswer = feedback?.correctIndex === i;
              const isChosen = feedback?.chosen === i;
              return (
                <button
                  key={i}
                  type="button"
                  disabled={pending || feedback !== null}
                  aria-label={feedback ? `${text}${isAnswer ? ", correct answer" : ""}${isChosen ? ", your answer" : ""}` : undefined}
                  onClick={() => answer(i)}
                  className={cn(
                    "flex min-h-14 w-full items-start gap-3 rounded-xl border px-4 py-3.5 text-left text-[1.0625rem] leading-snug transition-colors disabled:cursor-default",
                    !feedback && "border-border bg-card hover:border-primary/40",
                    feedback && isAnswer && "border-valid bg-valid-soft text-valid-strong",
                    feedback && isChosen && !isAnswer && "border-invalid bg-invalid-soft text-invalid-strong",
                    feedback && !isAnswer && !isChosen && "border-border text-muted-foreground",
                  )}
                >
                  <span aria-hidden className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border border-current/40 text-xs font-semibold">
                    {feedback && isAnswer ? <Check className="size-3.5" /> : feedback && isChosen ? <X className="size-3.5" /> : String.fromCharCode(65 + i)}
                  </span>
                  <span className="min-w-0 flex-1">{text}</span>
                </button>
              );
            })}
          </div>

          {feedback ? <Feedback feedback={feedback} /> : null}
        </div>
      ) : (
        <div key={item.key} className="animate-fade-in">
          <Flashcard card={item.card} flipped={flipped} onFlip={() => setFlipped((f) => !f)} label={label} />
        </div>
      )}

      {error ? (
        <p role="alert" className="mt-4 rounded-lg border border-warning bg-warning-soft px-4 py-3 text-warning-strong">
          {error}
        </p>
      ) : null}

      <div className="mt-6">
        {item.kind === "question" ? (
          feedback ? (
            <Button size="lg" className="w-full" onClick={next}>
              {index === items.length - 1 ? "Finish" : "Next"}
              <ArrowRight aria-hidden />
            </Button>
          ) : (
            <p className="text-center text-sm text-muted-foreground">{pending ? "Checking…" : "Tap an answer."}</p>
          )
        ) : flipped ? (
          <CardRatings onRate={rate} disabled={pending} />
        ) : (
          <Button size="lg" className="w-full" onClick={() => setFlipped(true)}>
            Show the meaning
          </Button>
        )}
      </div>
    </div>
  );
}

function Feedback({ feedback }: { feedback: ReviewFeedback }) {
  const clauses = feedback.clause.split(/[,;]/).map((c) => c.trim()).filter(Boolean);
  return (
    <div className="mt-5 animate-fade-in space-y-4" aria-live="polite">
      <p
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold",
          feedback.correct ? "bg-valid-soft text-valid-strong" : "bg-invalid-soft text-invalid-strong",
        )}
      >
        {feedback.correct ? <Check aria-hidden className="size-4" /> : <X aria-hidden className="size-4" />}
        {feedback.correct ? "Correct" : "Not quite"} · {nextReview(feedback.dueOn)}
      </p>
      {feedback.chosenWhy || feedback.correctWhy ? (
        <div className="space-y-1.5 text-[0.9375rem] leading-relaxed">
          {feedback.chosenWhy ? (
            <p>
              <span className="font-semibold">Why {feedback.correct ? "it is right" : "not"}: </span>
              {feedback.chosenWhy}
            </p>
          ) : null}
          {feedback.correctWhy ? (
            <p>
              <span className="font-semibold">Why the correct answer: </span>
              {feedback.correctWhy}
            </p>
          ) : null}
        </div>
      ) : null}
      <div className="rounded-lg border border-gold bg-gold-soft px-4 py-3 text-[0.9375rem] leading-relaxed">
        <p>{feedback.explanation}</p>
        {clauses.length ? (
          <p className="mt-2 flex flex-wrap items-center gap-1.5 text-sm text-gold-strong">
            <span className="font-semibold">Clause</span>
            {clauses.map((c) => (
              <ClauseChip key={c} clause={c} />
            ))}
          </p>
        ) : null}
      </div>
      <Link
        href={feedback.href}
        className="flex min-h-12 items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 font-medium text-primary hover:border-primary/40"
      >
        <BookOpen aria-hidden className="size-5" />
        Re-read this in the lesson
        <ArrowRight aria-hidden className="ml-auto size-4" />
      </Link>
    </div>
  );
}
