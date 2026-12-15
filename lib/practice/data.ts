import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { getLessons, getStandard, getStandards, WORDS_SLUG } from "@/lib/content/load";
import { readProgressRows } from "@/lib/learning/attempts";

import { getDeck, type DeckCard } from "./flashcards";
import { countDue } from "./review";
import { FLASHCARD_SESSION } from "./settings";

/*
 * Readers for the Practice screens. They take the user's own client (the
 * tables are readable by their owner) and the signed-in user's id.
 */

type Db = SupabaseClient;

export type SetupStandard = {
  slug: string;
  label: string;
  title: string;
  lessons: { position: number; title: string }[];
};

/** Visible standards with the lessons the student has passed. */
export async function getPracticeChoices(db: Db, userId: string): Promise<SetupStandard[]> {
  const out: SetupStandard[] = [];
  for (const standard of getStandards()) {
    const lessons = getLessons(standard.slug);
    const rows = await readProgressRows(db, userId, standard.slug);
    const passed = new Set(rows.filter((r) => r.status === "passed").map((r) => Number(r.lesson)));
    const list = lessons.map((l, i) => ({ position: i + 1, title: l.title })).filter((l) => passed.has(l.position));
    if (list.length) out.push({ slug: standard.slug, label: standard.label, title: standard.title, lessons: list });
  }
  return out;
}

export type PracticeSummary = {
  dueQuestions: number;
  dueTerms: number;
  /** Flashcards: all eligible terms, and those due or new. */
  deckSize: number;
  deckDue: number;
  /** Flashcards never studied yet (they top up Today's review). */
  deckNew: number;
  startedLessons: number;
  passedLessons: number;
};

export async function getPracticeSummary(db: Db, userId: string, today: string): Promise<PracticeSummary> {
  const [due, deck, choices] = await Promise.all([
    countDue(db, userId, today),
    getDeck(db, userId, today),
    getPracticeChoices(db, userId),
  ]);
  return {
    dueQuestions: due.questions,
    dueTerms: due.terms,
    deckSize: deck.cards.length,
    deckDue: deck.cards.filter((c) => c.due).length,
    deckNew: deck.cards.filter((c) => c.box === 0).length,
    startedLessons: deck.startedLessons,
    passedLessons: choices.reduce((n, s) => n + s.lessons.length, 0),
  };
}

/** A scheduled flashcard session: due cards (lowest box first), then new ones. */
export function studySession(cards: DeckCard[]): DeckCard[] {
  const due = cards.filter((c) => c.due && c.box > 0).sort((a, b) => a.box - b.box);
  const fresh = cards.filter((c) => c.box === 0);
  return [...due, ...fresh].slice(0, FLASHCARD_SESSION);
}

/** Whether a review item's standard and lesson are visible to students. */
export function isVisibleItem(standard: string, lesson: number | null): boolean {
  // Expressions from the word bank are filed under WORDS_SLUG, not a standard.
  if (standard === WORDS_SLUG) return lesson === null;
  if (!getStandard(standard)) return false;
  return lesson === null || lesson <= getLessons(standard).length;
}


export { todaysReviewSize, withNewCards } from "./today";
