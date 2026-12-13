"use client";

import { RotateCw } from "lucide-react";
import { useRef } from "react";

import { Arabic } from "@/components/study/arabic";
import { ClauseChips } from "@/components/study/clause-chip";
import type { TermCardView } from "@/lib/practice/review";
import { cn } from "@/lib/utils";

const SWIPE_PX = 50;

/**
 * One flashcard. Front: the term and its Arabic. Back: the meaning, an
 * example and the clauses. Tap, Enter/Space or a sideways swipe flips it.
 * The flip is a 3D turn; with reduced motion the global rule turns the
 * transition off, so the card simply changes face.
 */
export function Flashcard({
  card,
  flipped,
  onFlip,
  label,
}: {
  card: TermCardView;
  flipped: boolean;
  onFlip: () => void;
  /** e.g. "Card 3 of 12", for screen readers. */
  label?: string;
}) {
  const start = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);

  return (
    <div className="perspective-[1400px]">
      <button
        type="button"
        aria-pressed={flipped}
        aria-label={`${label ? `${label}. ` : ""}${flipped ? "Showing the meaning" : "Showing the term"}. Tap to flip.`}
        onClick={() => {
          if (swiped.current) {
            swiped.current = false;
            return;
          }
          onFlip();
        }}
        onPointerDown={(e) => {
          start.current = { x: e.clientX, y: e.clientY };
          swiped.current = false;
        }}
        onPointerUp={(e) => {
          const s = start.current;
          start.current = null;
          if (!s) return;
          const dx = e.clientX - s.x;
          if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(e.clientY - s.y)) {
            swiped.current = true;
            onFlip();
          }
        }}
        className={cn(
          "relative grid w-full touch-pan-y text-left transition-transform duration-500 ease-out transform-3d focus-visible:outline-none",
          flipped && "rotate-y-180",
        )}
      >
        <Face hidden={flipped}>
          <span className="text-xs font-semibold tracking-[0.1em] text-gold-strong uppercase">Term</span>
          <span className="mt-6 block text-center font-serif text-[1.75rem] leading-tight font-semibold text-heading md:text-[2rem]">
            {card.term}
          </span>
          {card.arabic ? (
            <span className="mt-3 block text-center text-2xl text-foreground/90">
              <Arabic>{card.arabic}</Arabic>
            </span>
          ) : null}
          <span className="mt-auto flex items-center justify-center gap-1.5 pt-6 text-sm text-muted-foreground">
            <RotateCw aria-hidden className="size-4" />
            Tap or swipe to see the meaning
          </span>
        </Face>
        <Face back hidden={!flipped}>
          <span className="flex items-baseline justify-between gap-3">
            <span className="text-xs font-semibold tracking-[0.1em] text-gold-strong uppercase">Meaning</span>
            <span className="truncate text-sm font-medium text-heading">{card.term}</span>
          </span>
          <span className="mt-3 block text-[1.0625rem] leading-relaxed md:text-lg">{card.meaning}</span>
          {card.example ? (
            <span className="mt-4 block border-l-2 border-note pl-3 text-[0.9375rem] leading-relaxed">
              <span className="block text-xs font-semibold text-note-strong">Example</span>
              {card.example}
            </span>
          ) : null}
          {card.clauses.length ? (
            <span className="mt-auto flex flex-wrap items-center gap-1.5 pt-5 text-sm text-muted-foreground">
              <span className="font-semibold">Clause</span>
              <ClauseChips clauses={card.clauses} />
            </span>
          ) : null}
        </Face>
      </button>
    </div>
  );
}

function Face({ back = false, hidden, children }: { back?: boolean; hidden: boolean; children: React.ReactNode }) {
  return (
    <span
      aria-hidden={hidden}
      className={cn(
        "surface col-start-1 row-start-1 flex min-h-72 flex-col p-5 backface-hidden md:min-h-80 md:p-7",
        back && "rotate-y-180",
      )}
    >
      {children}
    </span>
  );
}
