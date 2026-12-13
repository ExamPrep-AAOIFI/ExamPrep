/** Admin URLs, in one place (safe for server and browser code). */
export const adminRoutes = {
  home: "/admin",
  reports: (query?: Record<string, string | undefined>) => withQuery("/admin/reports", query),
  report: (id: string) => `/admin/reports/${id}`,
  users: (query?: Record<string, string | undefined>) => withQuery("/admin/users", query),
  user: (id: string) => `/admin/users/${id}`,
  activity: (query?: Record<string, string | undefined>) => withQuery("/admin/activity", query),
  announcements: "/admin/announcements",
  newAnnouncement: "/admin/announcements/new",
  announcement: (id: string) => `/admin/announcements/${id}`,
  questions: (standard: string, lesson: number) => `/admin/questions/${standard}/${lesson}`,
};

function withQuery(path: string, query?: Record<string, string | undefined>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value) params.set(key, value);
  }
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}
