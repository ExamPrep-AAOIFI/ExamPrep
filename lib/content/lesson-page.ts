import "server-only";

import { getLesson, getLessons, getStandard, getStandards } from "./load";

/** Static params for every lesson route (the lesson and its tabs). */
export function lessonParams() {
  return getStandards().flatMap((s) =>
    getLessons(s.slug).map((_, i) => ({ standard: s.slug, lesson: String(i + 1) })),
  );
}

/** The standard and lesson for a lesson route's params, or undefined. */
export function loadLessonPage(slug: string, lessonParam: string) {
  const standard = getStandard(slug);
  const position = Number(lessonParam);
  if (!standard || !Number.isInteger(position)) return undefined;
  const found = getLesson(slug, position);
  return found ? { standard, ...found } : undefined;
}
