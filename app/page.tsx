import { BookOpen, CalendarRange, ChartColumn, HeartHandshake, Library, LibraryBig, Trophy } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { AccountDeletedNotice } from "@/components/account-deleted-notice";
import { ContinueReading } from "@/components/home/continue-reading";
import { TodayCard } from "@/components/home/today-card";
import { ExamCountdown } from "@/components/profile/exam-countdown";
import { JourneyCard } from "@/components/retention/journey-card";
import { WelcomeBackCard } from "@/components/retention/welcome-back-card";
import { Button } from "@/components/ui/button";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { PageSection, PageShell } from "@/components/ui/page";
import { getCurrentUser, type CurrentUser } from "@/lib/auth/profile";
import { getCatalogue } from "@/lib/content/catalogue";
import { getLessons, getStandards } from "@/lib/content/load";
import { routes } from "@/lib/content/routes";
import { getLearningOverview, type StandardOverview } from "@/lib/learning/overview";
import { isOnPathway } from "@/lib/learning/progress";
import { LESSON_STATUS_LABELS } from "@/lib/learning/types";
import { getPlanPage } from "@/lib/plan/data";
import { PLAN_STATUS } from "@/lib/plan/labels";
import { planRoutes } from "@/lib/plan/routes";
import { countDue } from "@/lib/practice/review";
import { practiceRoutes } from "@/lib/practice/routes";
import { todayIn } from "@/lib/profile/dates";
import { getStreak } from "@/lib/profile/data";
import { partnerState } from "@/lib/partners/data";
import { profileRoutes } from "@/lib/profile/routes";
import { gapBeforeToday, journeyOf } from "@/lib/retention/journey";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/*
 * Home. Signed-in students: a greeting, Continue learning, Today and
 * Overall progress. Signed-out visitors: the banner and a way in. Who is
 * signed in is only known per request, so everything streams in.
 */

export default function Home() {
  return (
    <PageShell>
      <Suspense fallback={null}>
        <AccountDeletedNotice />
      </Suspense>
      <Suspense fallback={<HomeLoading />}>
        <HomeBody />
      </Suspense>
    </PageShell>
  );
}

function HomeLoading() {
  return (
    <div aria-hidden className="space-y-4">
      <div className="h-9 w-3/4 rounded-lg bg-muted/70" />
      <div className="h-5 w-1/2 rounded-lg bg-muted/50" />
      <div className="surface mt-10 h-40" />
    </div>
  );
}

async function HomeBody() {
  const user = await getCurrentUser();
  if (!user) return <SignedOutHome />;
  // Two modes: the CPSS exam pathway gets "Today"; everyone else reads freely.
  return isOnPathway(user) ? <SignedInHome user={user} /> : <ReadingHome user={user} />;
}

/** "Aisha Rahman" → "Aisha"; falls back to the username. */
function firstName(user: CurrentUser): string {
  const name = user.displayName?.trim().split(/\s+/)[0];
  return name || user.username || "";
}

async function SignedInHome({ user }: { user: CurrentUser }) {
  const today = todayIn(user.timeZone);
  const db = await createClient();
  const [overview, { streak }, due] = await Promise.all([
    getLearningOverview(user),
    getStreak(user),
    countDue(db, user.id, today).catch(() => null),
  ]);
  const name = firstName(user);
  const journey = journeyOf(streak.activeDays, today);
  const gap = gapBeforeToday(streak.activeDays, today);
  const last = gap !== null ? await lastLesson(db, user.id) : null;

  return (
    <>
      <h1 className="text-[2rem] leading-[1.15] font-semibold tracking-tight [overflow-wrap:anywhere] md:text-[2.25rem]">
        Assalamu alaikum{name ? `, ${name}` : ""}
      </h1>
      <p className="mt-2 text-[0.9375rem] text-muted-foreground">
        {streak.goalMetToday ? "You've met today's goal. Well done." : streak.metToday ? "Your streak is safe today. Keep going for your goal." : "Even a few minutes today keeps your streak going."}
      </p>

      {user.goal === "cpss" && user.examDate ? (
        <ExamCountdown examDate={user.examDate} today={today} className="mt-8" />
      ) : null}

      {last ? (
        <div className="mt-8">
          <WelcomeBackCard
            title={last.title}
            refresherHref={routes.lessonKeyPoints(last.slug, last.position)}
            lessonHref={routes.lesson(last.slug, last.position)}
          />
        </div>
      ) : null}

      {user.goal === "cpss" ? <PlanRow user={user} today={today} db={db} /> : null}

      <ContinueSection overview={overview} />

      <PageSection id="today" title="Today">
        <TodayCard
          minutes={streak.minutesToday}
          goal={user.dailyGoalMinutes}
          streak={streak.current}
          reviewsDue={due ? due.questions + due.terms : null}
          reviewHref={practiceRoutes.review}
          progressHref="/progress"
        />
      </PageSection>

      {journey.show ? (
        <div className="mt-4">
          <JourneyCard journey={journey} />
        </div>
      ) : null}

      <PartnerRow userId={user.id} />

      <OverallSection overview={overview} />
    </>
  );
}

/** The lesson the student touched last (for "Welcome back"), if it is still published. */
async function lastLesson(db: Awaited<ReturnType<typeof createClient>>, userId: string) {
  const { data } = await db
    .from("lesson_progress")
    .select("standard, lesson, updated_at")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data) return null;
  const lesson = getLessons(String(data.standard))[Number(data.lesson) - 1];
  return lesson ? { slug: String(data.standard), position: Number(data.lesson), title: lesson.title } : null;
}

/** Study partner: their week at a glance, or nothing when there is no partner. */
async function PartnerRow({ userId }: { userId: string }) {
  const admin = createAdminClient();
  if (!admin) return null;
  let state;
  try {
    state = await partnerState(admin, userId);
  } catch {
    return null;
  }
  if (state.kind === "none" || state.kind === "outgoing") return null;
  const details =
    state.kind === "incoming"
      ? "Asked to be your study partner"
      : `Studied on ${state.theirs.studiedDays} of the last 7 days · ${state.theirs.streak}-day streak`;
  return (
    <ListGroup className="mt-4">
      <ListRow
        href={profileRoutes.partner}
        icon={<HeartHandshake />}
        tone={state.kind === "incoming" ? "gold" : "soft"}
        title={`Study partner: ${state.person.name}`}
        details={details}
      />
    </ListGroup>
  );
}

/** CPSS students: the plan's status and this week's load, linking to /plan. */
async function PlanRow({ user, today, db }: { user: CurrentUser; today: string; db: Awaited<ReturnType<typeof createClient>> }) {
  let page;
  try {
    page = await getPlanPage(user, db, today);
  } catch (error) {
    console.error("[plan] home row failed", { error });
    return null;
  }
  const details =
    page.kind === "plan"
      ? [
          page.plan.phases.find((p) => p.id === page.plan.current)?.title,
          PLAN_STATUS[page.plan.status].label,
          page.plan.current === "learn" && page.plan.thisWeek.length
            ? `${page.plan.thisWeek.length} ${page.plan.thisWeek.length === 1 ? "task" : "tasks"} this week`
            : null,
        ]
          .filter(Boolean)
          .join(" · ")
      : "Choose your exam window to get a plan";
  return (
    <ListGroup className="mt-4">
      <ListRow href={planRoutes.plan} icon={<CalendarRange />} tone="primary" title="My CPSS plan" details={details} />
    </ListGroup>
  );
}

/** The standard to continue: one in progress, else the first not finished. */
function pickNext(overview: StandardOverview[]): StandardOverview | undefined {
  return (
    overview.find((o) => o.status === "in_progress" && o.next) ??
    overview.find((o) => o.status !== "completed" && o.next)
  );
}

function ContinueSection({ overview }: { overview: StandardOverview[] | null }) {
  if (!overview || overview.length === 0) return null;
  const pick = pickNext(overview);
  const lesson = pick?.next ? getLessons(pick.slug)[pick.next.position - 1] : undefined;
  return (
    <PageSection id="continue" title="Continue learning">
      <ListGroup>
        {pick?.next && lesson ? (
          <ListRow
            href={routes.lesson(pick.slug, pick.next.position)}
            icon={pick.next.position}
            tone="primary"
            title={lesson.title}
            details={`${pick.label} · Lesson ${pick.next.position} · ${LESSON_STATUS_LABELS[pick.next.status]}`}
          />
        ) : (
          <ListRow
            icon={<Trophy />}
            tone="valid"
            title="You've passed every lesson available"
            details="New standards appear in Learn as they're written."
          />
        )}
      </ListGroup>
    </PageSection>
  );
}

function OverallSection({ overview }: { overview: StandardOverview[] | null }) {
  const total = overview?.reduce((n, o) => n + o.total, 0) ?? 0;
  const passed = overview?.reduce((n, o) => n + o.passed, 0) ?? 0;
  const completed = overview?.filter((o) => o.status === "completed").length ?? 0;
  return (
    <PageSection id="overall" title="Overall progress">
      <ListGroup>
        <ListRow
          href="/learn"
          icon={<Library />}
          tone="primary"
          title={overview ? `${passed} of ${total} lessons` : "Your lessons"}
          details={
            overview
              ? `${completed} of ${overview.length} ${overview.length === 1 ? "standard" : "standards"} completed`
              : "Progress couldn't be loaded right now"
          }
        />
        <ListRow
          href="/progress"
          icon={<ChartColumn />}
          tone="gold"
          title="Your progress"
          details="This week, streak and weak areas"
        />
      </ListGroup>
    </PageSection>
  );
}

function SignedOutHome() {
  const catalogue = getCatalogue();
  const available = catalogue.filter((c) => c.slug).length;
  return (
    <div className="md:pt-6">
      <section className="space-y-3">
        <p className="text-sm font-semibold tracking-[0.14em] text-primary uppercase">AAOIFI CPSS exam prep</p>
        <h1 className="text-[2.25rem] leading-[1.1] font-semibold tracking-tight md:text-[2.75rem]">
          Shari&apos;ah Standards, made clear.
        </h1>
        <p className="max-w-xl text-lg leading-relaxed text-muted-foreground">
          Short lessons in plain English, with clause references, worked examples and quick revision pages.
        </p>
      </section>

      <div className="mt-8 grid grid-cols-2 gap-3 sm:max-w-sm">
        <Button asChild size="lg">
          <Link href="/signup">Sign up</Link>
        </Button>
        <Button asChild variant="outline" size="lg">
          <Link href="/login">Log in</Link>
        </Button>
      </div>

      <ListGroup className="mt-10">
        <ListRow
          href="/learn"
          icon={<BookOpen />}
          tone="primary"
          title="Browse the standards"
          details={`${available} available now · all ${catalogue.length} listed`}
        />
      </ListGroup>
    </div>
  );
}

/**
 * Home in normal mode: read the standards freely and study the terms. No
 * streaks, quizzes or plans here; those belong to the CPSS mode.
 */
function ReadingHome({ user }: { user: CurrentUser }) {
  const first = getStandards()[0];
  const name = firstName(user);
  return (
    <>
      <h1 className="text-[1.75rem] leading-tight font-semibold tracking-tight md:text-[2rem]">
        Assalamu alaikum{name ? `, ${name}` : ""}
      </h1>
      <p className="mt-1.5 text-[0.9375rem] text-muted-foreground">Read any standard, at your own pace.</p>

      <ContinueReading
        fallback={
          first
            ? { path: routes.lesson(first.slug, 1), title: getLessons(first.slug)[0]?.title ?? first.title, detail: `${first.label} · Lesson 1` }
            : null
        }
      />

      <ListGroup className="mt-6">
        <ListRow href="/learn" icon={<Library />} tone="soft" title="All standards" details="By number, every lesson open to read" />
        <ListRow
          href="/practice/flashcards?mode=browse"
          icon={<LibraryBig />}
          tone="soft"
          title="Flashcards"
          details="Arabic and finance terms, with meanings and examples"
        />
      </ListGroup>

      <section aria-labelledby="cpss-invite" className="mt-10 rounded-xl border-l-4 border-gold bg-gold-soft/50 px-4 py-4">
        <h2 id="cpss-invite" className="text-lg font-semibold">
          Preparing for the CPSS exam?
        </h2>
        <p className="mt-1 text-[0.9375rem] text-muted-foreground">
          Switch to CPSS mode for themed modules, quizzes, practice, mock exams, challenges and a study plan to your exam
          date.
        </p>
        <Button asChild variant="outline" size="lg" className="mt-3">
          <Link href={profileRoutes.goal}>Switch to CPSS mode</Link>
        </Button>
      </section>
    </>
  );
}
