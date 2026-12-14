/** URL builders for study pages, so paths live in one place. */
export const routes = {
  standard: (slug: string) => `/standards/${slug}`,
  lesson: (slug: string, position: number) =>
    `/standards/${slug}/lessons/${position}`,
  /** The lesson quiz: reached from the learning path (signed in only). */
  quiz: (slug: string, position: number, attemptId?: string) =>
    `/standards/${slug}/lessons/${position}/quiz${attemptId ? `?attempt=${attemptId}` : ""}`,
  /** The lesson's tabs: its key points and terms. */
  lessonKeyPoints: (slug: string, position: number) =>
    `/standards/${slug}/lessons/${position}/key-points`,
  lessonTerms: (slug: string, position: number) =>
    `/standards/${slug}/lessons/${position}/terms`,
  quizResults: (slug: string, position: number, attemptId: string) =>
    `/standards/${slug}/lessons/${position}/quiz/results/${attemptId}`,
  /** The standard test (signed in; opens once every lesson is passed). */
  standardTest: (slug: string, attemptId?: string) =>
    `/standards/${slug}/test${attemptId ? `?attempt=${attemptId}` : ""}`,
  standardTestResults: (slug: string, attemptId: string) => `/standards/${slug}/test/results/${attemptId}`,
  keyPoints: (slug: string) => `/standards/${slug}/key-points`,
  terms: (slug: string) => `/standards/${slug}/terms`,
};
