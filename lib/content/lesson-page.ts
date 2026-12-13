import "server-only";

import { getLesson, getLessons, getStandard, getStandards } from "./load";

/**
 * Static params that are never empty. With Cache Components, Next refuses
 * a generateStaticParams that returns nothing, which happens while nothing
 * of a kind is published yet; the placeholder ("none") renders a 404.
 */
export function atLeastOne<T extends Record<string, string>>(params: T[], placeholder: T): T[] {
  return params.length ? params : [placeholder];
}

/** Static params for every lesson route (the lesson and its tabs). */
export function lessonParams() {
  return atLeastOne(
    getStandards().flatMap((s) =>
      getLessons(s.slug).map((_, i) => ({ standard: s.slug, lesson: String(i + 1) })),
    ),
    { standard: "none", lesson: "1" },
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
