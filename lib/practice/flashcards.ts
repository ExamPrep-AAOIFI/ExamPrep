import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { getLessons, getStandards, getTerms } from "@/lib/content/load";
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
  const [progress, schedule] = await Promise.all([
    db.from("lesson_progress").select("standard, lesson").eq("user_id", userId),
    db.from("review_items").select("standard, item_id, box, due_on").eq("user_id", userId).eq("kind", "term"),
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
  let startedLessons = 0;
  for (const standard of getStandards()) {
    const lessons = getLessons(standard.slug);
    if (allTerms) {
      for (const term of getTerms(standard.slug)) {
        const s = rows.get(`${standard.slug}:${term.id}`);
        cards.push({ ...toTermCard(standard.slug, term), box: s?.box ?? 0, due: !s || s.dueOn <= today });
      }
      startedLessons += lessons.length;
      continue;
    }
    const mine = started.get(standard.slug);
    if (!mine) continue;
    const covers = lessons.filter((_, i) => mine.has(i + 1)).flatMap((l) => l.covers);
    startedLessons += lessons.filter((_, i) => mine.has(i + 1)).length;
    if (!covers.length) continue;
    for (const term of termsForLesson(getTerms(standard.slug), covers)) {
      const s = rows.get(`${standard.slug}:${term.id}`);
      cards.push({ ...toTermCard(standard.slug, term), box: s?.box ?? 0, due: !s || s.dueOn <= today });
    }
  }
  return { cards, startedLessons };
}
