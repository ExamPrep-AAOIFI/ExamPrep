/** URL builders for study pages, so paths live in one place. */
export const routes = {
  standard: (slug: string) => `/standards/${slug}`,
  lesson: (slug: string, position: number) =>
    `/standards/${slug}/lessons/${position}`,
  keyPoints: (slug: string) => `/standards/${slug}/key-points`,
  terms: (slug: string) => `/standards/${slug}/terms`,
};
