/*
 * Contact us: the shared, client-safe parts. The Server Function
 * (app/help/actions.ts) checks everything again, and the database enforces
 * the limits (migration 20261220000000_feedback.sql).
 */

export const FEEDBACK_TOPICS = [
  { value: "general", label: "General question" },
  { value: "feature", label: "Feature request" },
  { value: "problem", label: "Problem with the app" },
  { value: "partnership", label: "Partnership or contributing" },
  { value: "other", label: "Other" },
] as const;

export type FeedbackTopic = (typeof FEEDBACK_TOPICS)[number]["value"];

export const FEEDBACK_STATUSES = ["new", "replied", "closed"] as const;
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];

export const FEEDBACK_STATUS_LABELS: Record<FeedbackStatus, string> = {
  new: "New",
  replied: "Replied",
  closed: "Closed",
};

export const SUBJECT_MIN = 3;
export const SUBJECT_MAX = 120;
export const MESSAGE_MIN = 10;
export const MESSAGE_MAX = 2000;
export const REPLY_MAX = 4000;
export const MESSAGES_PER_DAY = 5;

/** Screenshots: private Storage bucket, inside the sender's own folder. */
export const FEEDBACK_BUCKET = "feedback";
export const SCREENSHOT_MAX_BYTES = 2 * 1024 * 1024;
export const SCREENSHOT_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

export function isFeedbackTopic(value: unknown): value is FeedbackTopic {
  return FEEDBACK_TOPICS.some((t) => t.value === value);
}

export function topicLabel(topic: string): string {
  return FEEDBACK_TOPICS.find((t) => t.value === topic)?.label ?? "Other";
}

export function isFeedbackStatus(value: unknown): value is FeedbackStatus {
  return (FEEDBACK_STATUSES as readonly string[]).includes(String(value));
}
