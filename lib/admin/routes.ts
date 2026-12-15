/** Admin URLs, in one place (safe for server and browser code). */
export const adminRoutes = {
  home: "/admin",
  reports: (query?: Record<string, string | undefined>) => withQuery("/admin/reports", query),
  report: (id: string) => `/admin/reports/${id}`,
  users: (query?: Record<string, string | undefined>) => withQuery("/admin/users", query),
  user: (id: string, request?: string) => withQuery(`/admin/users/${id}`, { request }),
  inbox: (query?: Record<string, string | undefined>) => withQuery("/admin/inbox", query),
  inboxMessage: (id: string) => `/admin/inbox/${id}`,
  activity: (query?: Record<string, string | undefined>) => withQuery("/admin/activity", query),
  announcements: "/admin/announcements",
  newAnnouncement: "/admin/announcements/new",
  announcement: (id: string) => `/admin/announcements/${id}`,
  questions: (standard: string, lesson: number) => `/admin/questions/${standard}/${lesson}`,
  // Content editor
  content: "/admin/content",
  contentStandard: (standard: string) => `/admin/content/${standard}`,
  contentLesson: (standard: string, lesson: number) => `/admin/content/${standard}/lessons/${lesson}`,
  editCard: (standard: string, lesson: number, key: string, report?: string) =>
    withQuery(`/admin/content/${standard}/lessons/${lesson}/cards/${encodeURIComponent(key)}`, { report }),
  editDetails: (standard: string, lesson: number) => `/admin/content/${standard}/lessons/${lesson}/details`,
  editKeyPoint: (standard: string, index: number, report?: string) =>
    withQuery(`/admin/content/${standard}/key-points/${index + 1}`, { report }),
  contentTerms: (standard: string) => `/admin/content/${standard}/terms`,
  editTerm: (standard: string, id: string, report?: string) =>
    withQuery(`/admin/content/${standard}/terms/${encodeURIComponent(id)}`, { report }),
  /** Lesson 0 is the standard's mock exam bank (questions/mock.yaml). */
  editQuestion: (standard: string, lesson: number, id: string, report?: string) =>
    withQuery(
      lesson === 0
        ? `/admin/content/${standard}/mock/${encodeURIComponent(id)}`
        : `/admin/content/${standard}/lessons/${lesson}/questions/${encodeURIComponent(id)}`,
      { report },
    ),
  contentMock: (standard: string) => `/admin/content/${standard}/mock`,
  examSettings: "/admin/exam",
  examWindows: "/admin/exam-windows",
  loginHelp: "/admin/login-help",
  certificates: "/admin/certificates",
  edits: (query?: Record<string, string | undefined>) => withQuery("/admin/edits", query),
  edit: (id: string) => `/admin/edits/${id}`,
  // Insights and publishing
  stats: (query?: Record<string, string | undefined>) => withQuery("/admin/stats", query),
  quality: (query?: Record<string, string | undefined>) => withQuery("/admin/quality", query),
  exports: "/admin/exports",
  exportFile: (kind: "users" | "reports" | "quiz-results") => `/admin/export/${kind}`,
  publish: "/admin/publish",
  preview: (standard: string) => `/admin/preview/${standard}`,
  previewLesson: (standard: string, lesson: number) => `/admin/preview/${standard}/lessons/${lesson}`,
  previewKeyPoints: (standard: string) => `/admin/preview/${standard}/key-points`,
  previewTerms: (standard: string) => `/admin/preview/${standard}/terms`,
};

function withQuery(path: string, query?: Record<string, string | undefined>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value) params.set(key, value);
  }
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}
