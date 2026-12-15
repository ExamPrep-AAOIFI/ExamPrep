"use server";

import { headers } from "next/headers";

import { askModel, cardContext, helperProvider } from "@/lib/ai/helper";
import { AI_DAILY_LIMIT, AI_PAUSE_DURING_ATTEMPT_HOURS, AI_QUESTION_MAX } from "@/lib/ai/settings";
import { getCurrentUser } from "@/lib/auth/profile";
import { todayIn } from "@/lib/profile/dates";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type HelperResult =
  | { ok: true; answer: string; left: number }
  | { ok: false; message: string; left?: number };

/** Whether the student has a quiz, test, mock exam or challenge open right now. */
async function hasOpenAttempt(userId: string): Promise<boolean> {
  const supabase = await createClient();
  const since = new Date(Date.now() - AI_PAUSE_DURING_ATTEMPT_HOURS * 3600_000).toISOString();
  const open = (table: string) =>
    supabase.from(table).select("user_id", { count: "exact", head: true }).eq("user_id", userId).is("submitted_at", null).gte("started_at", since);
  const results = await Promise.all([
    open("quiz_attempts"),
    open("practice_attempts"),
    open("standard_test_attempts"),
    open("mock_attempts"),
    open("challenge_runs"),
    supabase
      .from("match_players")
      .select("match_id, matches!inner(status, created_at)", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("status", "joined")
      .in("matches.status", ["lobby", "live"])
      .gte("matches.created_at", since),
  ]);
  return results.some((r) => (r.count ?? 0) > 0);
}

/**
 * The lesson study helper: answers a question about one card of a lesson,
 * from that card only. Signed-in students, at most AI_DAILY_LIMIT a day,
 * never while a quiz, test, mock exam or challenge is open.
 */
export async function askHelper(input: {
  standard: string;
  lesson: number;
  cardKey: string;
  question: string;
}): Promise<HelperResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "Please log in to ask the study helper." };

  const question = typeof input.question === "string" ? input.question.trim() : "";
  if (question.length < 3) return { ok: false, message: "Please write your question first." };
  if (question.length > AI_QUESTION_MAX) return { ok: false, message: `Please keep your question under ${AI_QUESTION_MAX} characters.` };
  if (typeof input.standard !== "string" || !Number.isInteger(input.lesson) || typeof input.cardKey !== "string") {
    return { ok: false, message: "This card wasn't found." };
  }
  const context = cardContext(input.standard, input.lesson, input.cardKey);
  if (!context) return { ok: false, message: "This card wasn't found." };
  // On Vercel, the deployment's own OIDC token signs in to AI Gateway.
  const oidc = (await headers()).get("x-vercel-oidc-token");
  if (!helperProvider(oidc)) return { ok: false, message: "The study helper isn't switched on yet. Please try again later." };

  if (await hasOpenAttempt(user.id)) {
    return { ok: false, message: "The study helper is paused while you have a quiz, test, mock exam or challenge open. Finish or submit it first." };
  }

  const admin = createAdminClient();
  if (!admin) return { ok: false, message: "The study helper isn't available right now." };
  const day = todayIn(user.timeZone);
  const { data: used, error } = await admin.rpc("take_ai_question", {
    p_user: user.id,
    p_day: day,
    p_limit: AI_DAILY_LIMIT,
    p_delta: 1,
  });
  if (error) {
    console.error("[ai-helper] usage check failed", error.message);
    return { ok: false, message: "The study helper isn't available right now." };
  }
  if (Number(used) < 0) {
    return { ok: false, message: `You've asked ${AI_DAILY_LIMIT} questions today. The helper is ready again tomorrow.`, left: 0 };
  }

  const reply = await askModel(context, question, oidc);
  if (!reply.ok) {
    // A failed answer doesn't count.
    const { data: back } = await admin.rpc("take_ai_question", { p_user: user.id, p_day: day, p_limit: AI_DAILY_LIMIT, p_delta: -1 });
    return {
      ok: false,
      message: reply.reason === "off" ? "The study helper isn't switched on yet." : "The study helper couldn't answer just now. Please try again.",
      left: Math.max(0, AI_DAILY_LIMIT - Number(back ?? used)),
    };
  }
  return { ok: true, answer: reply.answer, left: Math.max(0, AI_DAILY_LIMIT - Number(used)) };
}

/** Questions left today, for the helper panel. */
export async function helperQuestionsLeft(): Promise<number | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("ai_helper_usage")
    .select("questions")
    .eq("user_id", user.id)
    .eq("day", todayIn(user.timeZone))
    .maybeSingle();
  return Math.max(0, AI_DAILY_LIMIT - Number(data?.questions ?? 0));
}
