/** Profile URLs, in one place (safe for server and browser code). */
export const profileRoutes = {
  home: "/profile",
  edit: "/profile/edit",
  goal: "/profile/goal",
  dailyGoal: "/profile/daily-goal",
  dailyReview: "/profile/daily-review",
  bookmarks: "/profile/bookmarks",
  reports: "/profile/reports",
  appearance: "/profile/appearance",
  account: "/profile/account",
  help: "/profile/help",
  contact: (topic?: string) => (topic ? `/profile/contact?topic=${encodeURIComponent(topic)}` : "/profile/contact"),
  messages: "/profile/messages",
  whatsNew: "/profile/whats-new",
  about: "/profile/about",
  licences: "/profile/about/licences",
  licence: (slug: string) => `/profile/about/licences/${slug}`,
};
