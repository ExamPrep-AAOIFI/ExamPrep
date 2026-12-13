/** URL builders for study pages, so paths live in one place. */
export const routes = {
  standard: (slug: string) => `/standards/${slug}`,
  lesson: (slug: string, position: number) =>
    `/standards/${slug}/lessons/${position}`,
  /** The lesson quiz: reached from the learning path (signed in only). */
  quiz: (slug: string, position: number) =>
    `/standards/${slug}/lessons/${position}/quiz`,
  quizResults: (slug: string, position: number, attemptId: string) =>
    `/standards/${slug}/lessons/${position}/quiz/results/${attemptId}`,
  keyPoints: (slug: string) => `/standards/${slug}/key-points`,
  terms: (slug: string) => `/standards/${slug}/terms`,
};
