/** Push notification rules (safe for server and browser code). */

/** The switches in Profile → Notifications, with their profile column and default. */
export const PUSH_SWITCHES = [
  { key: "challengeInvites", column: "push_challenge_invites", label: "Challenge invites", detail: "A friend challenges you, or your team is challenged", defaultOn: true },
  { key: "teamInvites", column: "push_team_invites", label: "Team invites", detail: "Someone invites you to their team", defaultOn: true },
  { key: "results", column: "push_results", label: "Results ready", detail: "A duel or team challenge you played has finished", defaultOn: true },
  { key: "dailyReady", column: "push_daily_ready", label: "Daily challenge ready", detail: "Each day when the new daily challenge opens", defaultOn: false },
  { key: "streakReminder", column: "push_streak_reminder", label: "Study time reminder", detail: "At your study time, if you haven't reached today's goal yet", defaultOn: false },
  { key: "partner", column: "push_partner", label: "Study partner", detail: "Partner requests and nudges", defaultOn: true },
  { key: "weeklyRecap", column: "push_weekly_recap", label: "Weekly recap", detail: "Every Monday: your week at a glance", defaultOn: true },
  { key: "examReminders", column: "push_exam_reminders", label: "CPSS reminders", detail: "Registration closing soon for your exam window", defaultOn: true },
] as const;

export type PushSwitchKey = (typeof PUSH_SWITCHES)[number]["key"];
export type PushPrefs = Record<PushSwitchKey, boolean>;

/** A profile row's switches. Pure. */
export function prefsOf(row: Record<string, unknown> | null | undefined): PushPrefs {
  return Object.fromEntries(
    PUSH_SWITCHES.map((s) => [s.key, typeof row?.[s.column] === "boolean" ? (row[s.column] as boolean) : s.defaultOn]),
  ) as PushPrefs;
}

/** Which switch a notification type belongs to (other types are never pushed). */
export const PUSH_TYPE_SWITCH: Record<string, PushSwitchKey> = {
  duel_invite: "challengeInvites",
  team_challenge: "challengeInvites",
  team_invite: "teamInvites",
  challenge_result: "results",
  daily_ready: "dailyReady",
  streak_reminder: "streakReminder",
  exam_reminder: "examReminders",
  partner_request: "partner",
  partner_accepted: "partner",
  partner_nudge: "partner",
  weekly_recap: "weeklyRecap",
};

/** Notifications older than this when they are delivered are not pushed (only shown in the bell). */
export const PUSH_MAX_AGE_MINUTES = 30;
/** How long a push service keeps trying to deliver (seconds). Invites go stale quickly. */
export const PUSH_TTL_SECONDS: Record<PushSwitchKey, number> = {
  challengeInvites: 120,
  teamInvites: 24 * 3600,
  results: 6 * 3600,
  dailyReady: 6 * 3600,
  streakReminder: 3 * 3600,
  examReminders: 24 * 3600,
  partner: 12 * 3600,
  weeklyRecap: 24 * 3600,
};
/** At most this many notifications per delivery run. */
export const PUSH_BATCH = 200;
/** Browsers (subscriptions) one student may have. */
export const PUSH_MAX_DEVICES = 10;

/** The evening reminder's cron hour is in vercel.json; it is sent to everyone whose day is not done. */
export const REMINDER_TIME_LABEL = "8 pm Malaysia time";

/**
 * Study time reminders: the local hour for each study time (Profile → Goal),
 * and the hour used when none is set. Vercel Hobby runs each cron job within
 * its hour, so a reminder arrives some time during that hour.
 */
export const STUDY_TIME_HOURS = { fajr: 6, morning: 8, lunch: 13, evening: 18, night: 21 } as const;
export const DEFAULT_REMINDER_HOUR = 20;

/**
 * The browser push services we send to. A subscription's endpoint must be on
 * one of them, so a made-up endpoint can't make our server call another site.
 * Exact hosts, or a suffix starting with ".".
 */
export const PUSH_SERVICE_HOSTS = [
  "fcm.googleapis.com", // Chrome, Edge on Android, Samsung Internet, Opera
  "android.googleapis.com",
  "updates.push.services.mozilla.com", // Firefox
  ".push.services.mozilla.com",
  "web.push.apple.com", // Safari, iPhone and iPad home screen apps
  ".push.apple.com",
  ".notify.windows.com", // Edge on Windows
] as const;

/** True for an https endpoint on one of PUSH_SERVICE_HOSTS (default port, no user info). */
export function isPushServiceEndpoint(endpoint: string): boolean {
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.port !== "" || url.username || url.password) return false;
  const host = url.hostname.toLowerCase();
  return PUSH_SERVICE_HOSTS.some((h) => (h.startsWith(".") ? host.endsWith(h) && host.length > h.length : host === h));
}
