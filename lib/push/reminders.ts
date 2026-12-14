import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { challengeRoutes } from "@/lib/challenge/routes";
import { CHALLENGE_TIME_ZONE, DAILY_QUESTIONS } from "@/lib/challenge/settings";
import { saveWinners } from "@/lib/league/data";
import { leagueWeek } from "@/lib/league/week";
import { REGISTRATION_REMINDER_DAYS } from "@/lib/plan/settings";
import { planRoutes } from "@/lib/plan/routes";
import { addDays, daysBetween, todayIn } from "@/lib/profile/dates";
import { RECAP_PATH } from "@/lib/recap/settings";

import { deliverPush } from "./deliver";
import { DEFAULT_REMINDER_HOUR, STUDY_TIME_HOURS } from "./settings";

type Db = SupabaseClient;

/** Students with this switch on and at least one device. */
async function audience(db: Db, column: string) {
  const { data: subs } = await db.from("push_subscriptions").select("user_id");
  const ids = [...new Set(((subs ?? []) as { user_id: string }[]).map((s) => s.user_id))];
  if (ids.length === 0) return [];
  const { data } = await db
    .from("profiles")
    .select("id, time_zone, daily_goal_minutes, study_time")
    .in("id", ids)
    .eq(column, true)
    .is("suspended_at", null);
  return (data ?? []) as { id: string; time_zone: string | null; daily_goal_minutes: number | null; study_time: string | null }[];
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
  const registration =
    (await runRegistrationReminders(db).catch((error) => {
      console.error("[reminders] registration failed", { error });
      return 0;
    })) +
    (await runWeeklyRecap(db).catch((error) => {
      console.error("[reminders] weekly recap failed", { error });
      return 0;
    }));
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

/** The local hour (0–23) in a time zone, or null for an unknown zone. */
function localHour(zone: string | null, now: Date): number | null {
  try {
    const h = new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: zone ?? CHALLENGE_TIME_ZONE }).format(now);
    return Number(h) % 24;
  } catch {
    return null;
  }
}

/**
 * Runs once in every hour (vercel.json has one daily job per UTC hour): at
 * each student's study time (STUDY_TIME_HOURS, in their own time zone)
 * reminds those who switched it on and haven't reached today's goal.
 */
export async function runStudyReminder(db: Db, now = new Date()): Promise<{ reminded: number }> {
  const people = (await audience(db, "push_streak_reminder")).filter((p) => {
    const hour = localHour(p.time_zone, now);
    const target = STUDY_TIME_HOURS[p.study_time as keyof typeof STUDY_TIME_HOURS] ?? DEFAULT_REMINDER_HOUR;
    return hour === target;
  });
  if (people.length === 0) return { reminded: 0 };
  const days = new Map(people.map((p) => [p.id, todayIn(p.time_zone, now)]));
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
    const [title, body] =
      done === 0
        ? ["It's your study time", `A few minutes keeps your streak going. Today's goal: ${goal} minutes.`]
        : ["Nearly there", `${left} more minute${left === 1 ? "" : "s"} to reach today's goal.`];
    await remind(db, p.id, "streak_reminder", title, body, "/");
    reminded++;
  }
  await deliverPush(db);
  return { reminded };
}

/**
 * Mondays (part of the daily run, Malaysia time): a "Your week" notification
 * for every student who studied last week, linking to /recap.
 */
export async function runWeeklyRecap(db: Db, now = new Date()): Promise<number> {
  const today = todayIn(CHALLENGE_TIME_ZONE, now);
  if (new Date(`${today}T00:00:00Z`).getUTCDay() !== 1) return 0;
  const from = addDays(today, -7);
  const to = addDays(today, -1);
  const { data } = await db.from("daily_activity").select("user_id, minutes").gte("day", from).lte("day", to).gt("minutes", 0);
  const totals = new Map<string, { days: number; minutes: number }>();
  for (const r of (data ?? []) as { user_id: string; minutes: number }[]) {
    const t = totals.get(r.user_id) ?? { days: 0, minutes: 0 };
    totals.set(r.user_id, { days: t.days + 1, minutes: t.minutes + r.minutes });
  }
  for (const [userId, t] of totals) {
    await remind(
      db,
      userId,
      "weekly_recap",
      "Your week in StudyHub",
      `You studied on ${t.days} day${t.days === 1 ? "" : "s"}, ${t.minutes} minute${t.minutes === 1 ? "" : "s"} in all. See what's next.`,
      RECAP_PATH,
    );
  }
  return totals.size;
}
