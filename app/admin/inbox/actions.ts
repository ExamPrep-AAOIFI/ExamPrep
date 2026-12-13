"use server";

import { refresh, revalidatePath } from "next/cache";

import { getStaff, NOT_ALLOWED } from "@/lib/admin/auth";
import { UUID } from "@/lib/admin/data";
import { adminRoutes } from "@/lib/admin/routes";
import { isFeedbackStatus, REPLY_MAX } from "@/lib/help/feedback";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/*
 * Admin → Inbox. Staff (checked here, and again by the policy) change only
 * the status and the reply. Database triggers set who replied and when,
 * mark the message Replied, notify the sender ("We replied to your
 * message") and log the change in admin_activity.
 */

export type InboxActionState = { error?: string; saved?: boolean };

export async function replyToMessage(_prev: InboxActionState, formData: FormData): Promise<InboxActionState> {
  if (!getSupabaseEnv()) return { error: "Supabase is not set up." };
  const user = await getStaff();
  if (!user) return { error: NOT_ALLOWED };

  const id = String(formData.get("id") ?? "");
  const reply = String(formData.get("reply") ?? "").trim();
  const requested = String(formData.get("status") ?? "");
  if (!UUID.test(id)) return { error: "That message could not be found." };
  if (reply.length > REPLY_MAX) return { error: `Please keep the reply under ${REPLY_MAX} characters.` };
  if (requested && !isFeedbackStatus(requested)) return { error: "Please choose a status." };

  const supabase = await createClient();
  const { data: current } = await supabase.from("feedback_messages").select("reply, status").eq("id", id).maybeSingle();
  if (!current) return { error: "That message could not be found." };

  const changes: Record<string, string | null> = {};
  if (reply && reply !== current.reply) changes.reply = reply;
  // A new reply without a chosen status becomes "replied" (trigger).
  let status = requested || current.status;
  if (changes.reply && status === "new") status = "replied";
  if (status !== current.status) changes.status = status;
  if (Object.keys(changes).length === 0) return { error: reply ? "Nothing changed." : "Please write a reply." };

  const { data, error } = await supabase.from("feedback_messages").update(changes).eq("id", id).select("id");
  if (error || !data?.length) {
    console.error("[admin] reply failed", { code: error?.code, message: error?.message ?? "no row" });
    return { error: "Could not save. Please try again." };
  }

  revalidatePath(adminRoutes.home);
  revalidatePath("/admin/inbox");
  revalidatePath(adminRoutes.inboxMessage(id));
  revalidatePath("/admin/activity");
  // The sender's My messages and Profile row show the reply.
  revalidatePath("/profile", "layout");
  refresh();
  return { saved: true };
}
