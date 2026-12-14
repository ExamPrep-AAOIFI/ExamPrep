import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { challengeRoutes } from "@/lib/challenge/routes";
import { CHALLENGE_TIME_ZONE, DAILY_QUESTIONS } from "@/lib/challenge/settings";
import { saveWinners } from "@/lib/league/data";
import { leagueWeek } from "@/lib/league/week";
import { REGISTRATION_REMINDER_DAYS } from "@/lib/plan/settings";
import { planRoutes } from "@/lib/plan/routes";
import { daysBetween, todayIn } from "@/lib/profile/dates";

import { deliverPush } from "./deliver";

type Db = SupabaseClient;

/** Students with this switch on and at least one device. */
async function audience(db: Db, column: string) {
  const { data: subs } = await db.from("push_subscriptions").select("user_id");
  const ids = [...new Set(((subs ?? []) as { user_id: string }[]).map((s) => s.user_id))];
  if (ids.length === 0) return [];
  const { data } = await db
    .from("profiles")
    .select("id, time_zone, daily_goal_minutes")
    .in("id", ids)
    .eq(column, true)
    .is("suspended_at", null);
  return (data ?? []) as { id: string; time_zone: string | null; daily_goal_minutes: number | null }[];
}

async function remind(db: Db, userId: string, type: string, title: string, body: string, link: string) {
  const { error } = await db.rpc("add_reminder_notification", { p_user: userId, p_type: type, p_title: title, p_body: body, p_link: link });
  if (error) console.error("[reminders] add failed", { code: error.code, message: error.message });
}

/**
 * Runs at the start of the challenge day (vercel.json): keeps last week's
 * league winners (on Mondays the week has just ended), then tells students
 * who asked for it that the new daily challenge is ready.
 */
export async function runDailyReady(db: Db): Promise<{ reminded: number; registration: number }> {
  await saveWinners(db, leagueWeek(Date.now(), 1));
  const registration = await runRegistrationReminders(db).catch((error) => {
    console.error("[reminders] registration failed", { error });
    return 0;
  });
  const people = await audience(db, "push_daily_ready");
  if (people.length === 0) {
    if (registration > 0) await deliverPush(db);
    return { reminded: 0, registration };
  }
  // Only students who can play (a passed lesson).
  const { data: passed } = await db
    .from("lesson_progress")
    .select("user_id")
    .in("user_id", people.map((p) => p.id))
    .eq("status", "passed");
  const can = new Set(((passed ?? []) as { user_id: string }[]).map((r) => r.user_id));
  let reminded = 0;
  for (const p of people) {
    if (!can.has(p.id)) continue;
    await remind(db, p.id, "daily_ready", "Today's daily challenge is ready", `${DAILY_QUESTIONS} new questions from the lessons you passed.`, challengeRoutes.daily);
    reminded++;
  }
  await deliverPush(db);
  return { reminded, registration };
}

/**
 * CPSS registration reminders (part of the daily run, Malaysia time):
 * REGISTRATION_REMINDER_DAYS before a window's registration deadline, every
 * CPSS student whose exam date is that window gets a bell notification
 * (pushed if "CPSS reminders" is on). Returns how many were added.
 */
export async function runRegistrationReminders(db: Db, now = new Date()): Promise<number> {
  const today = todayIn(CHALLENGE_TIME_ZONE, now);
  const { data: windows } = await db
    .from("exam_windows")
    .select("label, exam_date, registration_deadline")
    .eq("exam", "cpss")
    .not("registration_deadline", "is", null);
  let added = 0;
  for (const w of (windows ?? []) as { label: string; exam_date: string; registration_deadline: string }[]) {
    const days = daysBetween(today, w.registration_deadline);
    if (!(REGISTRATION_REMINDER_DAYS as readonly number[]).includes(days)) continue;
    const { data: students } = await db
      .from("profiles")
      .select("id")
      .eq("goal", "cpss")
      .eq("exam_date", w.exam_date)
      .is("suspended_at", null);
    const when = days === 1 ? "tomorrow" : `in ${days} days`;
    for (const s of (students ?? []) as { id: string }[]) {
      await remind(
        db,
        s.id,
        "exam_reminder",
        `CPSS registration closes ${when}`,
        `Registration for the ${w.label} sitting closes ${when}. Register with AAOIFI if you haven't yet.`,
        planRoutes.plan,
      );
      added++;
    }
  }
  return added;
}

/** Runs in the evening (vercel.json): reminds students whose daily goal isn't met yet. */
export async function runStreakReminder(db: Db): Promise<{ reminded: number }> {
  const people = await audience(db, "push_streak_reminder");
  if (people.length === 0) return { reminded: 0 };
  const days = new Map(people.map((p) => [p.id, todayIn(p.time_zone)]));
  const { data: activity } = await db
    .from("daily_activity")
    .select("user_id, day, minutes")
    .in("user_id", people.map((p) => p.id))
    .in("day", [...new Set(days.values())]);
  const minutes = new Map<string, number>();
  for (const a of (activity ?? []) as { user_id: string; day: string; minutes: number }[]) {
    if (days.get(a.user_id) === a.day) minutes.set(a.user_id, a.minutes);
  }
  let reminded = 0;
  for (const p of people) {
    const goal = p.daily_goal_minutes ?? 10;
    const done = minutes.get(p.id) ?? 0;
    if (done >= goal) continue;
    const left = goal - done;
    await remind(db, p.id, "streak_reminder", "Keep your streak going", `${left} more minute${left === 1 ? "" : "s"} to reach today's goal.`, "/");
    reminded++;
  }
  await deliverPush(db);
  return { reminded };
}
