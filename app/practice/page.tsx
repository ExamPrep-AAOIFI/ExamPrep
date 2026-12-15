import { CalendarCheck, CircleX, ClipboardCheck, Dumbbell, LibraryBig, LogIn } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { ContinueCard } from "@/components/home/continue-card";
import { Notice } from "@/components/learning/notice";
import { Button } from "@/components/ui/button";
import { InfoButton, InfoLine } from "@/components/ui/info-button";
import { IconTile, ListGroup, ListRow } from "@/components/ui/list-row";
import { PageSection, PageShell, PageTitle } from "@/components/ui/page";
import { CpssOnly } from "@/components/mode/cpss-only";
import { getCurrentUser } from "@/lib/auth/profile";
import { isOnPathway } from "@/lib/learning/progress";
import { getPracticeSummary, isVisibleItem, todaysReviewSize } from "@/lib/practice/data";
import { countMistakes } from "@/lib/practice/review";
import { practiceRoutes } from "@/lib/practice/routes";
import { todayIn } from "@/lib/profile/dates";
import { profileRoutes } from "@/lib/profile/routes";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Practice" };

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export default function PracticePage() {
  return (
    <PageShell width="narrow">
      <PageTitle
        eyebrow="Keep it fresh"
        title="Practice"
        description="Three steps: review a little every day, test yourself, then sit a mock exam."
      />
      <Suspense fallback={<p className="mt-10 text-muted-foreground" role="status">Loading…</p>}>
        <PracticeHome />
      </Suspense>
    </PageShell>
  );
}

async function PracticeHome() {
  if (!getSupabaseEnv()) {
    return <Notice className="mt-10" tone="warning" title="Practice is not set up yet">Sign-in is not configured on this site.</Notice>;
  }
  const user = await getCurrentUser();
  if (!user) {
    return (
      <div className="surface mt-10 flex flex-col items-start gap-4 p-4 md:p-5">
        <IconTile tone="soft" size="lg">
          <Dumbbell />
        </IconTile>
        <div>
          <h2 className="text-xl font-semibold">Log in to practise</h2>
          <p className="mt-1 text-muted-foreground">
            Your review schedule, flashcards and practice quizzes are saved to your account.
          </p>
        </div>
        <Button asChild size="lg">
          <Link href="/login">
            <LogIn aria-hidden />
            Log in
          </Link>
        </Button>
      </div>
    );
  }
  if (!isOnPathway(user)) return <CpssOnly what="Practice" />;

  const supabase = await createClient();
  let s;
  let mistakes = 0;
  try {
    [s, mistakes] = await Promise.all([
      getPracticeSummary(supabase, user.id, todayIn(user.timeZone)),
      countMistakes(supabase, user.id, isVisibleItem),
    ]);
  } catch (error) {
    console.error("[practice] summary failed", { error });
    return <Notice className="mt-10" tone="warning" title="Practice could not be loaded">Please try again in a moment.</Notice>;
  }
  const due = s.dueQuestions + s.dueTerms;
  const today = todaysReviewSize(due, s.deckNew, user.dailyReviewSize);

  return (
    <>
      <NextStep
        step={
          today > 0
            ? { href: practiceRoutes.review, title: "Do today's review", why: `${plural(today, "item")}, about 5 minutes. It brings back what you're about to forget.` }
            : mistakes > 0
              ? { href: practiceRoutes.mistakes, title: "Fix your mistakes", why: `${plural(mistakes, "question")} you got wrong. Answer each right twice and it's gone.` }
              : s.passedLessons > 0
                ? { href: practiceRoutes.setup(), title: "Take a practice quiz", why: "You're all caught up. A mixed quiz on passed lessons keeps them fresh." }
                : { href: "/learn", title: "Start with a lesson", why: "Practice builds on what you've studied. Pass a lesson quiz to unlock most of it." }
        }
      />

      <PageSection
        id="review"
        title="1 · Today's review"
        action={
          <InfoButton title="Today's review">
            <InfoLine label="When">Every day, about 5 minutes.</InfoLine>
            <InfoLine label="What">
              One short session that mixes the questions you got wrong, the questions and flashcards due today, and a
              few new flashcards from the lessons you have started.
            </InfoLine>
            <InfoLine label="Why">
              Answering from memory, just before you would forget, is what makes it stick. A wrong answer comes back
              until you get it right twice in a row.
            </InfoLine>
            <p>
              Size: {plural(user.dailyReviewSize, "item")} a day.{" "}
              <Link href={profileRoutes.dailyReview} className="font-medium text-primary underline underline-offset-4">
                Change it
              </Link>
            </p>
          </InfoButton>
        }
      >
        <ListGroup>
          <ListRow
            href={today > 0 ? practiceRoutes.review : undefined}
            icon={<CalendarCheck />}
            tone={today > 0 ? "primary" : "valid"}
            title={today > 0 ? "Start today's review" : "All caught up today"}
            details={today > 0 ? `${plural(today, "item")} · about 5 minutes` : "New items arrive tomorrow"}
          />
        </ListGroup>
        <div className="mt-2 flex flex-wrap gap-x-4 px-1 text-sm">
          {mistakes > 0 ? (
            <Link href={practiceRoutes.mistakes} className="inline-flex min-h-11 items-center gap-1.5 font-medium text-primary underline-offset-4 hover:underline">
              <CircleX aria-hidden className="size-4" />
              Practise my mistakes ({mistakes})
            </Link>
          ) : null}
          {s.deckSize > 0 ? (
            <Link href={practiceRoutes.flashcards("browse")} className="inline-flex min-h-11 items-center gap-1.5 font-medium text-primary underline-offset-4 hover:underline">
              <LibraryBig aria-hidden className="size-4" />
              Browse all flashcards
            </Link>
          ) : null}
        </div>
      </PageSection>

      <PageSection
        id="quiz"
        title="2 · Practice quiz"
        action={
          <Guide title="Practice quiz" when="After you pass a lesson, and about once a week." why="Mixed questions from the lessons you choose show what you really remember. Practice never changes your lesson progress." />
        }
      >
        <ListGroup>
          {s.passedLessons > 0 ? (
            <ListRow
              href={practiceRoutes.setup()}
              icon={<Dumbbell />}
              tone="primary"
              title="New practice quiz"
              details={`Choose from ${plural(s.passedLessons, "passed lesson")}`}
            />
          ) : (
            <ListRow
              href="/learn"
              icon={<Dumbbell />}
              tone="muted"
              title="Pass a lesson quiz first"
              details="Uses the lessons you have passed"
            />
          )}
        </ListGroup>
      </PageSection>

      <PageSection
        id="mock"
        title="3 · Mock exam"
        action={
          <Guide title="Mock exam" when="In the last 2–3 weeks before your CPSS exam (your plan suggests dates)." why="Timed papers across every standard rehearse the real exam." />
        }
      >
        <ListGroup>
          <ListRow
            href={practiceRoutes.mock}
            icon={<ClipboardCheck />}
            tone="gold"
            title="Mock exams"
            details="10 papers and a mixed mock"
          />
        </ListGroup>
      </PageSection>
    </>
  );
}

/** "When" and "Why" for a practice section, shown only when the "i" is tapped. */
function Guide({ title, when, why }: { title: string; when: string; why: string }) {
  return (
    <InfoButton title={title}>
      <InfoLine label="When">{when}</InfoLine>
      <InfoLine label="Why">{why}</InfoLine>
    </InfoButton>
  );
}

/** The one thing to do now, chosen from what's waiting: the hero card. */
function NextStep({ step }: { step: { href: string; title: string; why: string } }) {
  return <ContinueCard className="mt-8" eyebrow="Your next step" title={step.title} detail={step.why} href={step.href} action="Start" />;
}
