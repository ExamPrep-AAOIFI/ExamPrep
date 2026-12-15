/*
 * Today's review, pure helpers (no server imports, so they can be tested).
 */
import type { DeckCard } from "./flashcards";
import { reviewKeyFor as reviewKey } from "./keys";
import type { ReviewCard } from "./review";

/**
 * Today's review = the due items (questions, mistakes that are due, rated
 * flashcards), topped up with flashcards never studied yet, up to `size`.
 */
export function withNewCards(items: ReviewCard[], deck: DeckCard[], size: number): ReviewCard[] {
  const have = new Set(items.map((i) => i.key));
  const out = items.slice(0, size);
  for (const card of deck) {
    if (out.length >= size) break;
    if (card.box !== 0) continue;
    const key = reviewKey("term", card.standard, card.id);
    if (have.has(key)) continue;
    have.add(key);
    const { box, due, ...view } = card;
    void due;
    out.push({ kind: "term", key, standard: card.standard, box, card: view });
  }
  return out;
}

/** How many items Today's review holds. */
export function todaysReviewSize(dueItems: number, newCards: number, size: number): number {
  return Math.min(size, dueItems + newCards);
}
