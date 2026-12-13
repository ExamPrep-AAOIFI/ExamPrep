import "server-only";

import { getLessonMetas } from "@/lib/content/load";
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
