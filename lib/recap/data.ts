import "server-only";

import type { CurrentUser } from "@/lib/auth/profile";
import { getLessons } from "@/lib/content/load";
import { routes } from "@/lib/content/routes";
import { getLearningOverview } from "@/lib/learning/overview";
import { getPlanPage } from "@/lib/plan/data";
import { addDays, todayIn } from "@/lib/profile/dates";
import { createClient } from "@/lib/supabase/server";

/*
 * The weekly recap (/recap): last week, Monday to Sunday in the student's
 * own time zone. Worked out from what is already stored; nothing new is kept.
 */

export type Recap = {
  from: string;
  to: string;
  minutes: number;
  studiedDays: number;
  lessonsPassed: { label: string; href: string }[];
  quizzes: number;
  mistakesMastered: number;
  next: { title: string; href: string; details: string }[];
};

/** UTC instant of local midnight at the start of `day` in `zone`. */
function zonedMidnight(day: string, zone: string | null): Date {
  const guess = new Date(`${day}T00:00:00Z`);
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: zone ?? "UTC",
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).formatToParts(guess);
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
    const local = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"));
    return new Date(guess.getTime() - (local - guess.getTime()));
  } catch {
    return guess;
  }
}

export async function getRecap(user: CurrentUser): Promise<Recap> {
  const today = todayIn(user.timeZone);
  const weekday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7; // Monday = 0
  const from = addDays(today, -weekday - 7);
  const to = addDays(from, 6);
  const start = zonedMidnight(from, user.timeZone).toISOString();
  const end = zonedMidnight(addDays(to, 1), user.timeZone).toISOString();
  const db = await createClient();

  const [activity, passed, quizzes, mastered] = await Promise.all([
    db.from("daily_activity").select("day, minutes").eq("user_id", user.id).gte("day", from).lte("day", to),
    db
      .from("lesson_progress")
      .select("standard, lesson")
      .eq("user_id", user.id)
      .eq("status", "passed")
      .gte("passed_at", start)
      .lt("passed_at", end),
    db
      .from("quiz_attempts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .gte("submitted_at", start)
      .lt("submitted_at", end),
    db
      .from("review_items")
      .select("item_id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("kind", "question")
      .eq("box", 3)
      .gte("last_reviewed_at", start)
      .lt("last_reviewed_at", end),
  ]);

  const days = ((activity.data ?? []) as { day: string; minutes: number }[]).filter((d) => d.minutes > 0);
  const lessonsPassed = ((passed.data ?? []) as { standard: string; lesson: number }[]).flatMap((p) => {
    const lesson = getLessons(p.standard)[p.lesson - 1];
    return lesson ? [{ label: lesson.title, href: routes.lesson(p.standard, p.lesson) }] : [];
  });

  // What's next: the plan's week for CPSS students, else the next lesson.
  let next: Recap["next"] = [];
  if (user.goal === "cpss") {
    const page = await getPlanPage(user, db, today).catch(() => null);
    if (page?.kind === "plan") {
      next = page.plan.thisWeek.slice(0, 3).map((t) =>
        t.kind === "lesson"
          ? { title: t.title, href: routes.lesson(t.slug, t.position), details: `${t.label} · Lesson ${t.position}` }
          : { title: `${t.label} standard test`, href: routes.standardTest(t.slug), details: t.title },
      );
    }
  }
  if (next.length === 0) {
    const overview = (await getLearningOverview(user)) ?? [];
    const o = overview.find((x) => x.status === "in_progress" && x.next) ?? overview.find((x) => x.status !== "completed" && x.next);
    if (o?.next) {
      const lesson = getLessons(o.slug)[o.next.position - 1];
      if (lesson) next = [{ title: lesson.title, href: routes.lesson(o.slug, o.next.position), details: `${o.label} · Lesson ${o.next.position}` }];
    }
  }

  return {
    from,
    to,
    minutes: days.reduce((a, d) => a + d.minutes, 0),
    studiedDays: days.length,
    lessonsPassed,
    quizzes: quizzes.count ?? 0,
    mistakesMastered: mastered.count ?? 0,
    next,
  };
}
