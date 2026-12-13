import "server-only";

import { ListRow } from "@/components/ui/list-row";
import { getLessonMetas } from "@/lib/content/load";
import { routes } from "@/lib/content/routes";
import type { Standard } from "@/lib/content/types";
import { getQuestionCount } from "@/lib/learning/questions";

/** "6 lessons · 162 questions" for a standard (numbers only). */
export function standardDetails(slug: string, withMinutes = false): string {
  const lessons = getLessonMetas(slug);
  const questions = getQuestionCount(slug);
  const minutes = lessons.reduce((sum, l) => sum + l.estimatedMinutes, 0);
  return [
    `${lessons.length} ${lessons.length === 1 ? "lesson" : "lessons"}`,
    questions ? `${questions} questions` : null,
    withMinutes && minutes ? `about ${minutes} min` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** A standard in a list (Learn, Home): label tile, title, counts, chevron. */
export function StandardRow({ standard }: { standard: Standard }) {
  return (
    <ListRow
      href={routes.standard(standard.slug)}
      icon={standard.label.replace(/\s+/g, " ")}
      tone="primary"
      title={standard.title}
      details={standardDetails(standard.slug)}
    />
  );
}
