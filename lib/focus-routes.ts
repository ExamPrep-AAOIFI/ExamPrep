/**
 * Screens where the student is concentrating: no bottom navigation, and the
 * "new version" notice and announcements wait until they leave. A component
 * can also mark a focus moment with the `data-hold-updates` attribute (an
 * open checkpoint, the report form).
 */
const LESSON = /^\/standards\/[^/]+\/lessons\/[^/]+(?:\/(?:key-points|terms))?\/?$/;
const QUIZ = /^\/standards\/[^/]+\/(?:lessons\/[^/]+\/)?quiz(?:\/|$)/;
/** Practice sessions: the daily review, flashcards, a practice quiz and a mock exam (not their results). */
const PRACTICE = /^\/practice\/(?:review|flashcards|quiz\/[^/]+|mock\/[^/]+)\/?$/;

/** Lesson reading pages: they have their own top and bottom bars. */
export function hidesBottomNav(pathname: string): boolean {
  return LESSON.test(pathname) || QUIZ.test(pathname) || PRACTICE.test(pathname);
}

/** Quizzes and practice sessions: never interrupt them with notices. */
export function holdsUpdates(pathname: string): boolean {
  return QUIZ.test(pathname) || PRACTICE.test(pathname);
}

/**
 * In the browser: a quiz or a focus moment (`[data-hold-updates]`) is on
 * screen, so notices and announcements must wait.
 */
export function isHeld(pathname: string): boolean {
  return holdsUpdates(pathname) || document.querySelector("[data-hold-updates]") !== null;
}
