"use client";

import { ArrowLeft, ArrowRight, Check, ExternalLink } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, useTransition } from "react";

import { rateCard } from "@/app/practice/actions";
import { Button } from "@/components/ui/button";
import { reviewKeyFor } from "@/lib/practice/keys";
import { practiceRoutes } from "@/lib/practice/routes";
import type { TermCardView } from "@/lib/practice/review";
import type { CardRating } from "@/lib/practice/settings";

import { CardRatings } from "./card-ratings";
import { Flashcard } from "./flashcard";

/**
 * A flashcard session. "study": each card is rated Again / Good / Easy and
 * rescheduled on the server. "browse": every card, Back / Next, nothing is
 * saved.
 */
export function FlashcardDeck({ cards: initial, mode }: { cards: TermCardView[]; mode: "study" | "browse" }) {
  // Fixed for the session: rating a card refreshes the page data.
  const [cards] = useState(initial);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [done, setDone] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const card = cards[index];
  const finished = mode === "study" && index >= cards.length;

  function go(next: number) {
    setFlipped(false);
    setIndex(next);
  }

  // Keyboard: Space/Enter flip (the card button), arrows move in browse mode.
  useEffect(() => {
    if (mode !== "browse") return;
    function onKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLElement && e.target.closest("input, textarea, select")) return;
      if (e.key === "ArrowRight" && index < cards.length - 1) go(index + 1);
      if (e.key === "ArrowLeft" && index > 0) go(index - 1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, index, cards.length]);

  function rate(rating: CardRating) {
    setError(null);
    startTransition(async () => {
      const result = await rateCard(reviewKeyFor("term", card.standard, card.id), rating);
      if (!result.ok) {
        setError(result.message ?? "Your rating could not be saved.");
        return;
      }
      setDone((d) => d + 1);
      go(index + 1);
    });
  }

  if (finished) {
    return (
      <div className="surface p-6 text-center md:p-8" role="status">
        <span className="mx-auto grid size-12 place-items-center rounded-full bg-valid-soft text-valid-strong">
          <Check aria-hidden className="size-6" />
        </span>
        <h2 className="mt-4 text-2xl font-semibold">Session done</h2>
        <p className="mt-2 text-muted-foreground">
          You rated {done} card{done === 1 ? "" : "s"}. They come back when they are due.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Button asChild size="lg">
            <Link href={practiceRoutes.home}>Back to Practice</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href={practiceRoutes.flashcards("browse")}>Browse all</Link>
          </Button>
        </div>
      </div>
    );
  }

  const label = `Card ${index + 1} of ${cards.length}`;
  return (
    <div>
      <div className="mb-3 flex items-center justify-between text-sm text-muted-foreground">
        <span className="font-semibold text-primary">{label}</span>
        <span>{mode === "browse" ? "Browsing · not scheduled" : `${done} rated`}</span>
      </div>
      <div aria-hidden className="mb-4 h-1 overflow-hidden rounded-full bg-border">
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-300"
          style={{ width: `${((index + (mode === "browse" ? 1 : 0)) / cards.length) * 100}%` }}
        />
      </div>

      <Flashcard key={`${card.standard}:${card.id}`} card={card} flipped={flipped} onFlip={() => setFlipped((f) => !f)} label={label} />

      <div className="mt-3 flex justify-end">
        <Link
          href={card.href}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-primary hover:bg-secondary"
        >
          Open in Terms
          <ExternalLink aria-hidden className="size-3.5" />
        </Link>
      </div>

      {error ? (
        <p role="alert" className="mt-3 rounded-lg border border-warning bg-warning-soft px-4 py-3 text-warning-strong">
          {error}
        </p>
      ) : null}

      <div className="mt-4">
        {mode === "study" ? (
          flipped ? (
            <CardRatings onRate={rate} disabled={pending} />
          ) : (
            <Button type="button" size="lg" className="w-full" onClick={() => setFlipped(true)}>
              Show the meaning
            </Button>
          )
        ) : (
          <div className="flex items-center gap-3">
            <Button variant="outline" size="lg" className="min-w-28" disabled={index === 0} onClick={() => go(index - 1)}>
              <ArrowLeft aria-hidden />
              Back
            </Button>
            <span className="flex-1" />
            <Button size="lg" className="min-w-28" disabled={index === cards.length - 1} onClick={() => go(index + 1)}>
              Next
              <ArrowRight aria-hidden />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
