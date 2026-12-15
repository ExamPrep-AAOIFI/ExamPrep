"use client";

import { BookA, MessageSquareQuote } from "lucide-react";

export type NewTerm = { kind: "term" | "expression"; home: string; id: string; term: string };

/** Asks the lesson's tap box (LessonAnnotations) to open this word next to `el`. */
export const OPEN_TERM_EVENT = "studyhub:open-term";
export type OpenTermDetail = { home: string; id: string; el: HTMLElement };

/**
 * The terms and expressions that came up for the first time in this lesson,
 * at the end of its summary card. Tapping one opens its meaning, with
 * Understood, like the underlined word in the text.
 */
export function NewTermsList({ items }: { items: NewTerm[] }) {
  if (!items.length) return null;
  return (
    <section aria-labelledby="new-terms-heading" className="mt-8">
      <h3 id="new-terms-heading" className="font-sans text-[0.9375rem] font-semibold text-heading">
        New terms in this lesson
      </h3>
      <ul className="mt-3 flex flex-wrap gap-2">
        {items.map((t) => (
          <li key={`${t.home}:${t.id}`}>
            <button
              type="button"
              onClick={(e) =>
                window.dispatchEvent(
                  new CustomEvent<OpenTermDetail>(OPEN_TERM_EVENT, { detail: { home: t.home, id: t.id, el: e.currentTarget } }),
                )
              }
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-hairline bg-card px-3.5 text-sm hover:bg-muted"
            >
              {t.kind === "term" ? (
                <BookA aria-hidden className="size-4 text-primary" />
              ) : (
                <MessageSquareQuote aria-hidden className="size-4 text-primary" />
              )}
              {t.term}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
