/** Practice URLs, in one place (safe for server and browser code). */
export const practiceRoutes = {
  home: "/practice",
  review: "/practice/review",
  mistakes: "/practice/mistakes",
  flashcards: (mode?: "browse") => (mode ? `/practice/flashcards?mode=${mode}` : "/practice/flashcards"),
  setup: (query?: Record<string, string | undefined>) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(query ?? {})) if (v) params.set(k, v);
    const qs = params.toString();
    return qs ? `/practice/quiz?${qs}` : "/practice/quiz";
  },
  quiz: (attemptId: string) => `/practice/quiz/${attemptId}`,
  results: (attemptId: string) => `/practice/quiz/${attemptId}/results`,
  // Mock exam
  mock: "/practice/mock",
  mockExam: (attemptId: string) => `/practice/mock/${attemptId}`,
  mockResults: (attemptId: string) => `/practice/mock/${attemptId}/results`,
};
