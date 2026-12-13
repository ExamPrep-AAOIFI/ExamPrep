"use server";

import { refresh, revalidatePath } from "next/cache";

import { getCurrentUser } from "@/lib/auth/profile";
import {
  isFeedbackTopic,
  MESSAGE_MAX,
  MESSAGE_MIN,
  MESSAGES_PER_DAY,
  SUBJECT_MAX,
  SUBJECT_MIN,
} from "@/lib/help/feedback";
import { BUILD_ID } from "@/lib/legal";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/*
 * Contact us. Checks the input again and inserts with the user's own
 * session: row-level security, the column grants and the 5-a-day trigger
 * (migration 20261220000000_feedback.sql) check it once more.
 */

export type SendMessageInput = {
  topic: string;
  subject: string;
  message: string;
  /** "<user id>/<file>" in the feedback bucket, already uploaded. */
  screenshotPath: string | null;
};

export type SendMessageResult = { ok: true } | { ok: false; error: string };

export async function sendMessage(input: SendMessageInput): Promise<SendMessageResult> {
  if (!getSupabaseEnv()) return { ok: false, error: "Messages aren't available yet." };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Please log in to send a message." };

  const subject = String(input.subject ?? "").trim();
  const message = String(input.message ?? "").trim();
  if (!isFeedbackTopic(input.topic)) return { ok: false, error: "Please choose a topic." };
  if (subject.length < SUBJECT_MIN || subject.length > SUBJECT_MAX) {
    return { ok: false, error: `Please write a subject of ${SUBJECT_MIN} to ${SUBJECT_MAX} characters.` };
  }
  if (message.length < MESSAGE_MIN || message.length > MESSAGE_MAX) {
    return { ok: false, error: `Please write a message of ${MESSAGE_MIN} to ${MESSAGE_MAX} characters.` };
  }
  const path = input.screenshotPath;
  if (path !== null && !new RegExp(`^${user.id}/[A-Za-z0-9._-]{1,80}$`).test(String(path))) {
    return { ok: false, error: "That screenshot could not be attached. Please try again." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("feedback_messages").insert({
    topic: input.topic,
    subject,
    message,
    screenshot_path: path,
    build_id: BUILD_ID.slice(0, 100),
    page_path: "/profile/contact",
  });
  if (error) {
    if (error.message?.includes("feedback_limit")) {
      return {
        ok: false,
        error: `You can send up to ${MESSAGES_PER_DAY} messages a day. Please try again tomorrow.`,
      };
    }
    console.error("[help] message failed", { code: error.code, message: error.message });
    return { ok: false, error: "Your message could not be sent. Please try again." };
  }

  revalidatePath("/profile");
  revalidatePath("/profile/messages");
  revalidatePath("/admin");
  revalidatePath("/admin/inbox");
  refresh();
  return { ok: true };
}
