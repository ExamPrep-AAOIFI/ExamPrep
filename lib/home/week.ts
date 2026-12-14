import "server-only";

import type { createClient } from "@/lib/supabase/server";
import { addDays, todayIn } from "@/lib/profile/dates";

/*
 * Home → This week: Monday to Sunday in the student's time zone, built only
 * from what we already store: study minutes (daily_activity), review
 * answers (review_answers) and submitted lesson and practice quizzes
 * (quiz_attempts, practice_attempts). Students read their own rows (RLS).
 */

type Db = Awaited<ReturnType<typeof createClient>>;

export type WeekDay = {
  /** "YYYY-MM-DD" */
  day: string;
  today: boolean;
  future: boolean;
  minutes: number;
  reviews: number;
  quizzes: number;
};

export type WeekActivity = {
  days: WeekDay[];
  /** Review answers given today (for the rings card). */
  reviewsToday: number;
  /** Minutes this week, and days with any study. */
  minutes: number;
  studyDays: number;
};

/** Monday of the week that holds `day`. */
export function mondayOf(day: string): string {
  const dow = new Date(`${day}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  return addDays(day, -((dow + 6) % 7));
}

/** This week's activity, or null when it can't be read. */
export async function getWeekActivity(
  db: Db,
  userId: string,
  timeZone: string | null,
  { minutesOnly = false }: { minutesOnly?: boolean } = {},
): Promise<WeekActivity | null> {
  const today = todayIn(timeZone);
  const monday = mondayOf(today);
  const sunday = addDays(monday, 6);
  // Timestamps are read with a day's margin either side, then placed in the
  // student's own days.
  const from = `${addDays(monday, -1)}T00:00:00Z`;
  const to = `${addDays(sunday, 2)}T00:00:00Z`;

  const [activity, reviews, quizzes, practice] = await Promise.all([
    db.from("daily_activity").select("day, minutes").eq("user_id", userId).gte("day", monday).lte("day", sunday),
    minutesOnly
      ? null
      : db.from("review_answers").select("answered_at").eq("user_id", userId).gte("answered_at", from).lt("answered_at", to).limit(2000),
    minutesOnly
      ? null
      : db.from("quiz_attempts").select("submitted_at").eq("user_id", userId).gte("submitted_at", from).lt("submitted_at", to).limit(500),
    minutesOnly
      ? null
      : db.from("practice_attempts").select("submitted_at").eq("user_id", userId).gte("submitted_at", from).lt("submitted_at", to).limit(500),
  ]);
  if (activity.error || reviews?.error || quizzes?.error || practice?.error) {
    console.error("[home] week activity failed", {
      error: activity.error ?? reviews?.error ?? quizzes?.error ?? practice?.error,
    });
    return null;
  }

  const days: WeekDay[] = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(monday, i);
    return { day, today: day === today, future: day > today, minutes: 0, reviews: 0, quizzes: 0 };
  });
  const byDay = new Map(days.map((d) => [d.day, d]));
  const dayOf = (ts: string) => byDay.get(todayIn(timeZone, new Date(ts)));

  for (const row of activity.data ?? []) {
    const d = byDay.get(String(row.day));
    if (d) d.minutes += Number(row.minutes) || 0;
  }
  for (const row of reviews?.data ?? []) {
    const d = dayOf(String(row.answered_at));
    if (d) d.reviews += 1;
  }
  for (const row of [...(quizzes?.data ?? []), ...(practice?.data ?? [])]) {
    const d = dayOf(String(row.submitted_at));
    if (d) d.quizzes += 1;
  }

  return {
    days,
    reviewsToday: byDay.get(today)?.reviews ?? 0,
    minutes: days.reduce((n, d) => n + d.minutes, 0),
    studyDays: days.filter((d) => d.minutes > 0).length,
  };
}
