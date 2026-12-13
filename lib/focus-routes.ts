/**
 * Screens where the student is concentrating: no bottom navigation, and the
 * "new version" notice waits until they leave. A component can also mark a
 * focus moment with the `data-hold-updates` attribute (an open checkpoint).
 */
const LESSON = /^\/standards\/[^/]+\/lessons\/[^/]+\/?$/;
const QUIZ = /^\/standards\/[^/]+\/(?:lessons\/[^/]+\/)?quiz(?:\/|$)/;

/** Lesson reading pages: they have their own top and bottom bars. */
export function hidesBottomNav(pathname: string): boolean {
  return LESSON.test(pathname) || QUIZ.test(pathname);
}

/** Quizzes: never interrupt them with notices. */
export function holdsUpdates(pathname: string): boolean {
  return QUIZ.test(pathname);
}
