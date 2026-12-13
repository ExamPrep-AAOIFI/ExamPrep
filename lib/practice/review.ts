import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { getTerms } from "@/lib/content/load";
import { routes } from "@/lib/content/routes";
import type { Term } from "@/lib/content/types";
import { getQuestions, type Question } from "@/lib/learning/questions";
import type { QuizQuestionView } from "@/lib/learning/types";
import { isValidTimeZone, todayIn } from "@/lib/profile/dates";

import { parseReviewKey, reviewKeyFor as reviewKey, type ReviewKind } from "./keys";
import { schedule, type ReviewResult } from "./schedule";
import type { CardRating } from "./settings";

/*
 * The review schedule, on the server. Every function takes the admin
 * client (lib/supabase/admin.ts) and the id of a user the caller has
 * already checked with getCurrentUser(); every query is scoped to that
 * user. Question answers never leave the server before grading.
 */

type Db = SupabaseClient;

export type { ReviewKind };

export type ReviewRow = {
  kind: ReviewKind;
  standard: string;
  item_id: string;
  lesson: number | null;
  box: number;
  due_on: string;
  last_result: string | null;
  pending_order: number[] | null;
};

const ROW = "kind, standard, item_id, lesson, box, due_on, last_result, pending_order";

/** Today in the user's time zone (from the profile). */
export async function userToday(db: Db, userId: string): Promise<string> {
  const { data } = await db.from("profiles").select("time_zone").eq("id", userId).maybeSingle();
  const zone = data?.time_zone;
  return todayIn(isValidTimeZone(zone) ? zone : null);
}

/**
 * Puts questions answered wrongly into box 1, due tomorrow (a question
 * already scheduled goes back to box 1). Never throws: a failure is logged
 * and the quiz result still stands.
 */
export async function addToReview(
  db: Db,
  userId: string,
  standard: string,
  questions: { lesson: number; id: string }[],
): Promise<void> {
  if (questions.length === 0) return;
  try {
    const today = await userToday(db, userId);
    const next = schedule(today, 1, "wrong");
    const { error } = await db.from("review_items").upsert(
      questions.map((q) => ({
        user_id: userId,
        kind: "question",
        standard,
        item_id: q.id,
        lesson: q.lesson,
        box: next.box,
        due_on: next.dueOn,
        last_result: "wrong",
        last_reviewed_at: new Date().toISOString(),
        pending_order: null,
      })),
      { onConflict: "user_id,kind,standard,item_id" },
    );
    if (error) console.error("[review] add failed", { code: error.code, message: error.message });
  } catch (error) {
    console.error("[review] add failed", { error });
  }
}

// ---- Due items ---------------------------------------------------------------

export function findQuestion(standard: string, lesson: number | null, id: string): Question | undefined {
  if (!lesson) return undefined;
  return getQuestions(standard, lesson).find((q) => q.id === id);
}

export function findTerm(standard: string, id: string): Term | undefined {
  return getTerms(standard).find((t) => t.id === id);
}

/** A term card as the browser sees it (terms are public content). */
export type TermCardView = {
  standard: string;
  id: string;
  term: string;
  arabic?: string;
  meaning: string;
  example?: string;
  clauses: string[];
  /** The full Terms page of the standard, at this term. */
  href: string;
};

export function toTermCard(standard: string, t: Term): TermCardView {
  return {
    standard,
    id: t.id,
    term: t.term,
    arabic: t.arabic,
    meaning: t.meaning,
    example: t.example,
    clauses: t.clauses,
    href: `${routes.terms(standard)}#${encodeURIComponent(t.id)}`,
  };
}

export type ReviewCard =
  | { kind: "question"; key: string; standard: string; lesson: number; box: number; view: QuizQuestionView }
  | { kind: "term"; key: string; standard: string; box: number; card: TermCardView };

export { parseReviewKey, reviewKeyFor as reviewKey } from "./keys";

/** How many items are due today or earlier, by kind. */
export async function countDue(db: Db, userId: string, today: string): Promise<{ questions: number; terms: number }> {
  const { data, error } = await db.from("review_items").select("kind").eq("user_id", userId).lte("due_on", today);
  if (error) throw new Error(`Could not read the review schedule: ${error.message}`);
  const rows = data ?? [];
  return {
    questions: rows.filter((r) => r.kind === "question").length,
    terms: rows.filter((r) => r.kind === "term").length,
  };
}

/**
 * Today's daily review: due items (most overdue and lowest box first),
 * questions and terms mixed, up to `size`. Each question gets a fresh
 * option order, saved on its row so the answer can be graded later; only
 * the prompt and option texts are returned.
 */
export async function startDailyReview(
  db: Db,
  userId: string,
  today: string,
  size: number,
  isVisible: (standard: string, lesson: number | null) => boolean,
): Promise<ReviewCard[]> {
  const { data, error } = await db
    .from("review_items")
    .select(ROW)
    .eq("user_id", userId)
    .lte("due_on", today)
    .order("due_on", { ascending: true })
    .order("box", { ascending: true })
    .limit(200);
  if (error) throw new Error(`Could not read the review schedule: ${error.message}`);

  type Shown = { card: ReviewCard; order: number[] | null };
  const questions: Shown[] = [];
  const terms: Shown[] = [];
  for (const row of (data ?? []) as ReviewRow[]) {
    if (questions.length >= size && terms.length >= size) break;
    if (!isVisible(row.standard, row.lesson)) continue;
    if (row.kind === "question") {
      const q = findQuestion(row.standard, row.lesson, row.item_id);
      if (!q || questions.length >= size) continue;
      // Reuse an order already shown (a reload, or the page re-rendering
      // after an answer), so the screen and the grading always agree.
      const saved = Array.isArray(row.pending_order) ? (row.pending_order as number[]) : null;
      const reusable =
        saved !== null &&
        (q.type === "true_false" ? saved.length === 0 : saved.length === q.options.length && saved.every((o) => Number.isInteger(o) && o >= 0 && o < q.options.length));
      const order = reusable ? saved! : q.type === "true_false" ? [] : q.shuffleOptions ? shuffleIndexes(q.options.length) : q.options.map((_, i) => i);
      questions.push({
        order,
        card: {
          kind: "question",
          key: reviewKey("question", row.standard, q.id),
          standard: row.standard,
          lesson: row.lesson ?? 1,
          box: row.box,
          view: {
            type: q.type,
            prompt: q.prompt,
            options: q.type === "true_false" ? ["True", "False"] : order.map((o) => q.options[o].text),
          },
        },
      });
    } else {
      const t = findTerm(row.standard, row.item_id);
      if (!t || terms.length >= size) continue;
      terms.push({
        order: null,
        card: { kind: "term", key: reviewKey("term", row.standard, t.id), standard: row.standard, box: row.box, card: toTermCard(row.standard, t) },
      });
    }
  }

  // Mix: alternate questions and terms, keeping each in due order.
  const mixed: Shown[] = [];
  while (mixed.length < size && (questions.length || terms.length)) {
    const fromQuestions = questions.length > 0 && (terms.length === 0 || mixed.length % 2 === 0);
    mixed.push((fromQuestions ? questions.shift() : terms.shift())!);
  }

  // Save each question's option order on its row (graded against it later).
  const saves = await Promise.all(
    mixed.flatMap(({ card, order }) => {
      if (card.kind !== "question" || !order) return [];
      const parsed = parseReviewKey(card.key)!;
      return [
        db
          .from("review_items")
          .update({ pending_order: order })
          .eq("user_id", userId)
          .eq("kind", "question")
          .eq("standard", parsed.standard)
          .eq("item_id", parsed.id),
      ];
    }),
  );
  const failed = saves.find((r) => r.error);
  if (failed?.error) throw new Error(`Could not start the review: ${failed.error.message}`);
  return mixed.map((m) => m.card);
}

function shuffleIndexes(n: number): number[] {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---- Grading -----------------------------------------------------------------

export type ReviewFeedback = {
  correct: boolean;
  /** The option the student chose and the correct one, in display order. */
  chosen: number;
  correctIndex: number;
  chosenWhy?: string;
  correctWhy?: string;
  explanation: string;
  clause: string;
  difficulty: Question["difficulty"];
  /** The lesson card to re-read. */
  href: string;
  /** Where the item goes next. */
  box: number;
  dueOn: string;
};

async function saveResult(
  db: Db,
  userId: string,
  row: { kind: ReviewKind; standard: string; id: string; lesson: number | null },
  next: { box: number; dueOn: string },
  result: ReviewResult,
  answer: string,
  correct: boolean,
) {
  const now = new Date().toISOString();
  const { error } = await db.from("review_items").upsert(
    {
      user_id: userId,
      kind: row.kind,
      standard: row.standard,
      item_id: row.id,
      lesson: row.lesson,
      box: next.box,
      due_on: next.dueOn,
      last_result: result,
      last_reviewed_at: now,
      pending_order: null,
    },
    { onConflict: "user_id,kind,standard,item_id" },
  );
  if (error) throw new Error(`Could not save the review: ${error.message}`);
  const { error: answerError } = await db.from("review_answers").insert({
    user_id: userId,
    kind: row.kind,
    standard: row.standard,
    lesson: row.lesson,
    item_id: row.id,
    answer,
    correct,
  });
  if (answerError) console.error("[review] answer log failed", { code: answerError.code, message: answerError.message });
}

/**
 * Grades a daily-review question against the option order saved when the
 * review started, moves it to its next box and returns the explanation.
 * A question can be graded once per showing (the saved order is cleared).
 */
export async function gradeReviewQuestion(
  db: Db,
  userId: string,
  standard: string,
  id: string,
  display: number,
): Promise<{ ok: true; feedback: ReviewFeedback } | { ok: false; message: string }> {
  const { data } = await db
    .from("review_items")
    .select(ROW)
    .eq("user_id", userId)
    .eq("kind", "question")
    .eq("standard", standard)
    .eq("item_id", id)
    .maybeSingle();
  const row = data as ReviewRow | null;
  if (!row || !Array.isArray(row.pending_order)) {
    return { ok: false, message: "This question was already answered. Open the daily review again for the next one." };
  }
  const q = findQuestion(standard, row.lesson, id);
  if (!q) return { ok: false, message: "This question is no longer in the course." };
  const order = row.pending_order;
  const count = q.type === "true_false" ? 2 : order.length;
  if (!Number.isInteger(display) || display < 0 || display >= count) return { ok: false, message: "Please choose an answer." };

  let stored: string;
  let correct: boolean;
  let correctIndex: number;
  if (q.type === "true_false") {
    const chosen = display === 0;
    stored = String(chosen);
    correct = chosen === q.answer;
    correctIndex = q.answer ? 0 : 1;
  } else {
    stored = String(order[display]);
    correct = q.options[order[display]]?.correct === true;
    correctIndex = order.findIndex((o) => q.options[o]?.correct);
  }
  const today = await userToday(db, userId);
  const next = schedule(today, row.box, correct ? "correct" : "wrong");
  await saveResult(db, userId, { kind: "question", standard, id, lesson: row.lesson }, next, correct ? "correct" : "wrong", stored, correct);

  return {
    ok: true,
    feedback: {
      correct,
      chosen: display,
      correctIndex,
      chosenWhy: q.type === "true_false" ? undefined : q.options[order[display]]?.why,
      correctWhy: correct || q.type === "true_false" ? undefined : q.options[order[correctIndex]]?.why,
      explanation: q.explanation,
      clause: q.clause,
      difficulty: q.difficulty,
      href: `${routes.lesson(standard, row.lesson ?? 1)}${q.sectionHeading ? `#${q.sectionHeading}` : ""}`,
      box: next.box,
      dueOn: next.dueOn,
    },
  };
}

/** Rates a flashcard (Again / Good / Easy): a new card starts from box 0. */
export async function rateTerm(
  db: Db,
  userId: string,
  standard: string,
  id: string,
  rating: CardRating,
): Promise<{ box: number; dueOn: string }> {
  const { data } = await db
    .from("review_items")
    .select("box")
    .eq("user_id", userId)
    .eq("kind", "term")
    .eq("standard", standard)
    .eq("item_id", id)
    .maybeSingle();
  const today = await userToday(db, userId);
  const next = schedule(today, data ? Number(data.box) : 0, rating);
  await saveResult(db, userId, { kind: "term", standard, id, lesson: null }, next, rating, rating, rating !== "again");
  return next;
}
