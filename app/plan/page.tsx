import { CalendarClock, CalendarRange, ClipboardCheck, GraduationCap, Target } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Notice } from "@/components/learning/notice";
import { BackLink } from "@/components/study/back-link";
import { Button } from "@/components/ui/button";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { PageSection, PageShell } from "@/components/ui/page";
import { getCurrentUser } from "@/lib/auth/profile";
import { routes } from "@/lib/content/routes";
import type { PlanTask } from "@/lib/plan/build";
import { getPlanPage } from "@/lib/plan/data";
import { PHASE_TEXT, PLAN_STATUS, shortDate } from "@/lib/plan/labels";
import { REST_DAY_LABELS } from "@/lib/plan/settings";
import { practiceRoutes } from "@/lib/practice/routes";
import { countdownLabel, todayIn } from "@/lib/profile/dates";
import { profileRoutes } from "@/lib/profile/routes";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "My CPSS plan" };

const TONES = {
  valid: "bg-valid-soft text-valid-strong",
  info: "bg-info-soft text-info-strong",
  gold: "bg-gold-soft text-gold-strong",
  muted: "bg-muted text-muted-foreground",
} as const;

/**
 * The CPSS study plan: built back from the exam date (Learn → Revise →
 * Mock → Final days) and recalculated from real progress on every visit.
 */
export default function PlanPage() {
  return (
    <PageShell width="narrow">
      <BackLink href="/">Home</BackLink>
      <h1 className="mt-3 text-[2rem] leading-[1.1] font-normal tracking-tight text-heading md:text-[2.375rem]">My CPSS plan</h1>
      <Suspense fallback={<p className="mt-6 text-muted-foreground" role="status">Loading…</p>}>
        <Plan />
      </Suspense>
    </PageShell>
  );
}

function taskHref(t: PlanTask): string {
  return t.kind === "lesson" ? routes.lesson(t.slug, t.position) : routes.standardTest(t.slug);
}

function taskTitle(t: PlanTask): string {
  return t.kind === "lesson" ? t.title : `${t.label} standard test`;
}

async function Plan() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const today = todayIn(user.timeZone);
  const db = await createClient();
  const page = await getPlanPage(user, db, today);

  if (page.kind === "no_goal" || page.kind === "no_date" || page.kind === "past") {
    const title =
      page.kind === "no_goal"
        ? "Your goal is learning at your own pace"
        : page.kind === "no_date"
          ? "Choose your exam window"
          : "Your exam date has passed";
    const text =
      page.kind === "no_goal"
        ? "Switch your goal to the CPSS exam and choose a sitting, and StudyHub will plan your weeks back from the exam date."
        : page.kind === "no_date"
          ? "Pick the CPSS sitting you're aiming for. Your plan is built back from that date."
          : "Choose your next sitting and your plan starts again from today.";
    return (
      <div className="surface mt-6 flex flex-col items-start gap-4 p-4 md:p-5">
        <div>
          <h2 className="text-xl font-semibold">{title}</h2>
          <p className="mt-1 text-muted-foreground">{text}</p>
        </div>
        <Button asChild size="lg">
          <Link href={profileRoutes.goal}>
            <Target aria-hidden />
            Set goal and exam date
          </Link>
        </Button>
      </div>
    );
  }

  const { plan, window, laterWindow, examDate } = page;
  const status = PLAN_STATUS[plan.status];
  const phase = plan.phases.find((p) => p.id === plan.current)!;
  const restDay = REST_DAY_LABELS[user.restDay];

  return (
    <>
      <p className="mt-1.5 text-[0.9375rem] text-muted-foreground">
        {window ? `${window.label} sitting` : "CPSS exam"} · {shortDate(examDate)} · {countdownLabel(plan.daysLeft)}
      </p>

      <section aria-labelledby="status-heading" className="surface mt-6 p-4 md:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="status-heading" className="text-xl font-semibold">
            {phase.title}
          </h2>
          <span className={cn("rounded-full px-2.5 py-0.5 text-sm font-medium", TONES[status.tone])}>{status.label}</span>
        </div>
        <p className="mt-1 text-[0.9375rem] text-muted-foreground">{status.text}</p>
        <p className="mt-3 text-[0.9375rem]">
          {plan.lessonsPassed} of {plan.lessonsTotal} published lessons passed · {user.dailyGoalMinutes} minutes a day ·
          rest on {restDay}
        </p>

        {plan.suggestedDailyGoal ? (
          <p className="mt-4 rounded-lg border-l-4 border-gold bg-gold-soft px-4 py-3 text-[0.9375rem] leading-relaxed">
            <span className="font-semibold text-gold-strong">A small change: </span>
            {plan.suggestedDailyGoal} minutes a day would cover the lessons left before revision starts.{" "}
            <Link href={profileRoutes.dailyGoal} className="font-medium underline underline-offset-2">
              Change daily goal
            </Link>
          </p>
        ) : null}
        {plan.suggestLaterWindow ? (
          <p className="mt-4 rounded-lg border-l-4 border-gold bg-gold-soft px-4 py-3 text-[0.9375rem] leading-relaxed">
            <span className="font-semibold text-gold-strong">Worth considering: </span>
            even 20 minutes a day won&apos;t cover every lesson before this sitting.
            {laterWindow ? ` The ${laterWindow.label} sitting (${shortDate(laterWindow.examDate)}) would give you more time.` : ""}{" "}
            <Link href={profileRoutes.goal} className="font-medium underline underline-offset-2">
              Change exam window
            </Link>
          </p>
        ) : null}
      </section>

      {plan.current === "learn" && plan.thisWeek.length > 0 ? (
        <PageSection id="week" title="This week">
          <ListGroup>
            {plan.thisWeek.map((t) => (
              <ListRow
                key={t.kind === "lesson" ? `${t.slug}-${t.position}` : `${t.slug}-test`}
                href={taskHref(t)}
                icon={t.kind === "lesson" ? <GraduationCap /> : <ClipboardCheck />}
                tone={t.kind === "lesson" ? "soft" : "gold"}
                title={taskTitle(t)}
                details={`${t.label}${t.kind === "lesson" ? ` · Lesson ${t.position}` : ""} · about ${t.minutes} min`}
              />
            ))}
          </ListGroup>
          <p className="mt-3 px-1 text-sm text-muted-foreground">
            Five study days, then a review day (daily review and My mistakes), and {restDay} off.
          </p>
        </PageSection>
      ) : null}

      {plan.current !== "learn" ? (
        <PageSection id="now" title="Now">
          <ListGroup>
            <ListRow
              href={practiceRoutes.mistakes}
              icon={<Target />}
              tone="gold"
              title="My mistakes"
              details="Questions to get right twice in a row"
            />
            <ListRow href="/progress#weak" icon={<CalendarRange />} tone="soft" title="Weak areas" details="Parts you get wrong most" />
            <ListRow href={practiceRoutes.mock} icon={<ClipboardCheck />} tone="primary" title="Mock exams" details="Mock 1 to Mock 10" />
          </ListGroup>
        </PageSection>
      ) : null}

      <PageSection id="phases" title="Your phases">
        <ol className="surface divide-y divide-border">
          {plan.phases.map((p) => {
            const current = p.id === plan.current;
            const done = p.end <= today && !current;
            return (
              <li key={p.id} className={cn("px-4 py-3", current && "bg-primary/5")} aria-current={current ? "step" : undefined}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className={cn("font-semibold", done && "text-muted-foreground")}>{p.title}</span>
                  <span className="shrink-0 text-sm text-muted-foreground">
                    {p.start === p.end ? "—" : `${shortDate(p.start)} – ${shortDate(p.end)}`}
                  </span>
                </div>
                <p className="mt-0.5 text-sm text-muted-foreground">{PHASE_TEXT[p.id]}</p>
              </li>
            );
          })}
        </ol>
      </PageSection>

      {plan.mockSchedule.length > 0 ? (
        <PageSection id="mocks" title="Mock exam dates">
          <ListGroup>
            {plan.mockSchedule.map((m) => (
              <ListRow
                key={m.paper}
                href={practiceRoutes.mock}
                icon={<CalendarClock />}
                tone="soft"
                title={`Mock ${m.paper}`}
                details={`Suggested for ${shortDate(m.date)}`}
              />
            ))}
          </ListGroup>
          <p className="mt-3 px-1 text-sm text-muted-foreground">
            You can take any mock earlier, and as often as you like.
          </p>
        </PageSection>
      ) : null}

      {window?.registrationDeadline ? (
        <Notice className="mt-10" title="Registration">
          Register with AAOIFI for the {window.label} sitting by {shortDate(window.registrationDeadline)}. We&apos;ll remind you
          a week before and the day before.
        </Notice>
      ) : null}

      {plan.comingCount > 0 ? (
        <p className="mt-6 px-1 text-sm text-muted-foreground">
          The plan covers the standards published so far. {plan.comingCount} more are being written; your plan updates as
          each one arrives.
        </p>
      ) : null}
    </>
  );
}
