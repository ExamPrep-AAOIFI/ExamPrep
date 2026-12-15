import { NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/auth/profile";
import { createClient } from "@/lib/supabase/server";

/*
 * "Download my data": everything we store about the signed-in user, as a
 * JSON file. Read with the user's own session, so row-level security
 * guarantees it holds only their rows.
 */

/** Tables to export, with the column that holds the user's id. */
const TABLES = [
  ["lesson_progress", "user_id"],
  ["quiz_attempts", "user_id"],
  ["daily_activity", "user_id"],
  ["lesson_bookmarks", "user_id"],
  ["lesson_notes", "user_id"],
  ["lesson_highlights", "user_id"],
  ["understood_words", "user_id"],
  ["reports", "user_id"],
  ["notifications", "user_id"],
  ["announcement_reads", "user_id"],
  ["feedback_messages", "user_id"],
  ["review_items", "user_id"],
  ["review_answers", "user_id"],
  ["practice_attempts", "user_id"],
  ["mock_attempts", "user_id"],
  ["mock_answers", "user_id"],
  ["challenge_runs", "user_id"],
  ["challenge_answers", "user_id"],
  ["matches", "host_id"],
  ["match_players", "user_id"],
  ["match_answers", "user_id"],
  ["teams", "creator_id"],
  ["team_members", "user_id"],
  ["league_winners", "user_id"],
  ["push_subscriptions", "user_id"],
  ["standard_test_attempts", "user_id"],
  ["standard_completions", "user_id"],
  ["certificates", "user_id"],
  ["user_badges", "user_id"],
  ["blocks", "blocker_id"],
  ["standard_unlocks", "user_id"],
] as const;

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in first." }, { status: 401 });
  }
  const supabase = await createClient();
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();

  const tables: Record<string, unknown> = {};
  for (const [table, column] of TABLES) {
    const { data, error } = await supabase.from(table).select("*").eq(column, user.id);
    tables[table] = error ? { error: "Not available" } : data;
  }
  // Friend requests you sent or received.
  const friendships = await supabase
    .from("friendships")
    .select("*")
    .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`);
  tables.friendships = friendships.error ? { error: "Not available" } : friendships.data;
  const partners = await supabase
    .from("study_partners")
    .select("*")
    .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`);
  tables.study_partners = partners.error ? { error: "Not available" } : partners.data;

  const body = {
    exported_at: new Date().toISOString(),
    account: { id: user.id, email: user.email },
    profile,
    ...tables,
  };
  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="studyhub-my-data-${date}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
