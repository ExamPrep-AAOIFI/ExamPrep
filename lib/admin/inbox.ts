import "server-only";

import {
  FEEDBACK_BUCKET,
  isFeedbackStatus,
  isFeedbackTopic,
  type FeedbackStatus,
  type FeedbackTopic,
} from "@/lib/help/feedback";
import { createClient } from "@/lib/supabase/server";

import { UUID } from "./data";

/*
 * Admin → Inbox: Contact us messages. Read with the staff member's own
 * session; the feedback_messages policy lets staff read every message and
 * the "feedback" bucket policy lets them read the screenshots.
 */

type Client = Awaited<ReturnType<typeof createClient>>;

export type InboxMessage = {
  id: string;
  userId: string;
  topic: FeedbackTopic;
  subject: string;
  message: string;
  screenshotPath: string | null;
  buildId: string | null;
  pagePath: string | null;
  status: FeedbackStatus;
  reply: string | null;
  repliedBy: string | null;
  repliedAt: string | null;
  createdAt: string;
};

const COLUMNS =
  "id, user_id, topic, subject, message, screenshot_path, build_id, page_path, status, reply, replied_by, replied_at, created_at";

function toMessage(r: Record<string, unknown>): InboxMessage {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    topic: isFeedbackTopic(r.topic) ? r.topic : "other",
    subject: String(r.subject),
    message: String(r.message),
    screenshotPath: (r.screenshot_path as string | null) ?? null,
    buildId: (r.build_id as string | null) ?? null,
    pagePath: (r.page_path as string | null) ?? null,
    status: isFeedbackStatus(r.status) ? r.status : "new",
    reply: (r.reply as string | null) ?? null,
    repliedBy: (r.replied_by as string | null) ?? null,
    repliedAt: (r.replied_at as string | null) ?? null,
    createdAt: String(r.created_at),
  };
}

export type InboxFilters = { status?: FeedbackStatus; topic?: FeedbackTopic };

export function parseInboxFilters(params: Record<string, string | string[] | undefined>): InboxFilters {
  const one = (k: string) => (typeof params[k] === "string" ? (params[k] as string) : undefined);
  const status = one("status");
  const topic = one("topic");
  return {
    status: isFeedbackStatus(status) ? status : undefined,
    topic: isFeedbackTopic(topic) ? topic : undefined,
  };
}

export const INBOX_PAGE_SIZE = 50;

export async function listInbox(
  db: Client,
  filters: InboxFilters,
): Promise<{ messages: InboxMessage[]; error: boolean }> {
  let query = db.from("feedback_messages").select(COLUMNS).order("created_at", { ascending: false }).limit(INBOX_PAGE_SIZE);
  if (filters.status) query = query.eq("status", filters.status);
  if (filters.topic) query = query.eq("topic", filters.topic);
  const { data, error } = await query;
  if (error) {
    console.error("[admin] inbox failed", { code: error.code, message: error.message });
    return { messages: [], error: true };
  }
  return { messages: (data ?? []).map((r) => toMessage(r as Record<string, unknown>)), error: false };
}

export async function getInboxMessage(db: Client, id: string): Promise<InboxMessage | null> {
  if (!UUID.test(id)) return null;
  const { data } = await db.from("feedback_messages").select(COLUMNS).eq("id", id).maybeSingle();
  return data ? toMessage(data as Record<string, unknown>) : null;
}

/** A short-lived link to a private screenshot (10 minutes), or null. */
export async function screenshotUrl(db: Client, path: string | null): Promise<string | null> {
  if (!path) return null;
  const { data, error } = await db.storage.from(FEEDBACK_BUCKET).createSignedUrl(path, 600);
  if (error) return null;
  return data.signedUrl;
}
