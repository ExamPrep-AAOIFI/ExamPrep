import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { getExpressions, getLessons, getStandards, getTerms, WORDS_SLUG } from "@/lib/content/load";
import type { Term } from "@/lib/content/types";
import { termsForLesson } from "@/lib/content/lesson-scope";

import { toTermCard, type TermCardView } from "./review";

/*
 * Flashcards: terms from content (terms.yaml), only from lessons the
 * student has started (an "In progress" or "Passed" lesson: a lesson quiz
 * has been started). A term belongs to a lesson when its clauses overlap
 * the lesson's `covers` (lib/content/lesson-scope.ts).
 */

type Db = SupabaseClient;

export type DeckCard = TermCardView & {
  /** Box in the review schedule (0 = never rated). */
  box: number;
  /** Due today or earlier (or never rated). */
  due: boolean;
};

export type Deck = {
  /** Terms the student can study, in content order, with their schedule. */
  cards: DeckCard[];
  startedLessons: number;
};

/**
 * The student's flashcards. On the CPSS pathway: terms of the lessons they
 * have started. Otherwise (`allTerms`): every published term, to browse and
 * study freely.
 */
export async function getDeck(db: Db, userId: string, today: string, allTerms = false): Promise<Deck> {
  const [progress, schedule, understood] = await Promise.all([
    db.from("lesson_progress").select("standard, lesson").eq("user_id", userId),
    db.from("review_items").select("standard, item_id, box, due_on").eq("user_id", userId).eq("kind", "term"),
    db.from("understood_words").select("standard, item_id").eq("user_id", userId).order("created_at"),
  ]);
  if (progress.error) throw new Error(`Could not read lesson progress: ${progress.error.message}`);
  const started = new Map<string, Set<number>>();
  for (const r of progress.data ?? []) {
    const set = started.get(String(r.standard)) ?? new Set<number>();
    set.add(Number(r.lesson));
    started.set(String(r.standard), set);
  }
  const rows = new Map(
    (schedule.data ?? []).map((r) => [`${r.standard}:${r.item_id}`, { box: Number(r.box), dueOn: String(r.due_on) }]),
  );

  const cards: DeckCard[] = [];
  const added = new Set<string>();
  // A shared term is one card, kept under the standard whose terms.yaml holds it.
  const add = (term: Term, slug: string) => {
    const home = term.home ?? slug;
    const key = `${home}:${term.id}`;
    if (added.has(key)) return;
    added.add(key);
    const s = rows.get(key);
    const card = term.home && term.home !== WORDS_SLUG ? (getTerms(home).find((t) => t.id === term.id) ?? term) : term;
    cards.push({ ...toTermCard(home, card), box: s?.box ?? 0, due: !s || s.dueOn <= today });
  };
  let startedLessons = 0;
  for (const standard of getStandards()) {
    const lessons = getLessons(standard.slug);
    if (allTerms) {
      for (const term of getTerms(standard.slug)) add(term, standard.slug);
      startedLessons += lessons.length;
      continue;
    }
    const mine = started.get(standard.slug);
    if (!mine) continue;
    const covers = lessons.filter((_, i) => mine.has(i + 1)).flatMap((l) => l.covers);
    startedLessons += lessons.filter((_, i) => mine.has(i + 1)).length;
    if (!covers.length) continue;
    for (const term of termsForLesson(getTerms(standard.slug), covers)) add(term, standard.slug);
  }
  // Words the student marked "Understood" in lessons join the deck too
  // (their word bank): expressions, and terms from lessons not started yet.
  for (const w of understood.data ?? []) {
    const slug = String(w.standard);
    const id = String(w.item_id);
    const term = slug === WORDS_SLUG ? getExpressions().find((t) => t.id === id) : getTerms(slug).find((t) => t.id === id);
    if (term) add(term, slug);
  }
  return { cards, startedLessons };
}
