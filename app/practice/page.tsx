import { CalendarCheck, CircleX, ClipboardCheck, Dumbbell, Layers, LibraryBig, LogIn } from "lucide-react";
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
import { getPracticeSummary, isVisibleItem } from "@/lib/practice/data";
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
        description="A short review each day, flashcards, practice quizzes and mock exams."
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
  const today = Math.min(due, user.dailyReviewSize);

  return (
    <>
      <NextStep
        step={
          due > 0
            ? { href: practiceRoutes.review, title: "Do today's daily review", why: `${plural(today, "item")}, about 5 minutes. It brings back what you're about to forget.` }
            : mistakes > 0
              ? { href: practiceRoutes.mistakes, title: "Fix your mistakes", why: `${plural(mistakes, "question")} you got wrong. Answer each right twice and it's gone.` }
              : s.deckDue > 0
                ? { href: practiceRoutes.flashcards(), title: "Study your due flashcards", why: `${plural(s.deckDue, "card")} due. Terms stick best in short, regular rounds.` }
                : s.passedLessons > 0
                  ? { href: practiceRoutes.setup(), title: "Take a practice quiz", why: "You're all caught up. A mixed quiz on passed lessons keeps them fresh." }
                  : { href: "/learn", title: "Start with a lesson", why: "Practice builds on what you've studied. Pass a lesson quiz to unlock most of it." }
        }
      />

      <PageSection
        id="review"
        title="1 · Daily review"
        action={
          <Guide title="Daily review" when="Every day, about 5 minutes." why="Spaced review brings back each question and term just before you'd forget it. Wrong answers wait in My mistakes until you get them right twice in a row." />
        }
      >
        <ListGroup>
          <ListRow
            href={due > 0 ? practiceRoutes.review : undefined}
            icon={<CalendarCheck />}
            tone={due > 0 ? "primary" : "valid"}
            title={due > 0 ? "Start today's review" : "Nothing due today"}
            details={
              due > 0
                ? `${plural(today, "item")} · about 5 minutes`
                : "You're all caught up"
            }
          />
          <ListRow
            href={mistakes > 0 ? practiceRoutes.mistakes : undefined}
            icon={<CircleX />}
            tone={mistakes > 0 ? "gold" : "muted"}
            title="My mistakes"
            details={
              mistakes > 0
                ? plural(mistakes, "question")
                : "None right now"
            }
          />
          <ListRow
            href={profileRoutes.dailyReview}
            icon={<Layers />}
            tone="muted"
            title="Review size"
            details={`${user.dailyReviewSize} items a day`}
          />
        </ListGroup>
      </PageSection>

      <PageSection
        id="flashcards"
        title="2 · Flashcards"
        action={<Guide title="Flashcards" when="Whenever you have a few spare minutes." why="Short rounds make the Arabic terms and their meanings stick." />}
      >
        {s.deckSize > 0 ? (
          <ListGroup>
            <ListRow
              href={practiceRoutes.flashcards()}
              icon={<LibraryBig />}
              tone={s.deckDue > 0 ? "primary" : "soft"}
              title={s.deckDue > 0 ? "Study due cards" : "All cards reviewed"}
              details={`${plural(s.deckDue, "card")} due · ${plural(s.deckSize, "term")}`}
            />
            <ListRow
              href={practiceRoutes.flashcards("browse")}
              icon={<Layers />}
              tone="muted"
              title="Browse all"
              details="Every card, no schedule"
            />
          </ListGroup>
        ) : (
          <ListGroup>
            <ListRow
              href="/learn"
              icon={<LibraryBig />}
              tone="muted"
              title="No flashcards yet"
              details="Start a lesson to unlock its terms"
            />
          </ListGroup>
        )}
      </PageSection>

      <PageSection
        id="quiz"
        title="3 · Practice quiz"
        action={
          <Guide title="Practice quiz" when="About once a week, after you've passed some lessons." why="Mixed questions from several lessons show what you really remember. Practice never changes your lesson progress." />
        }
      >
        <ListGroup>
          {s.passedLessons > 0 ? (
            <ListRow
              href={practiceRoutes.setup()}
              icon={<Dumbbell />}
              tone="primary"
              title="New practice quiz"
              details={`${plural(s.passedLessons, "passed lesson")} to choose from`}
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
        title="4 · Mock exams"
        action={
          <Guide title="Mock exams" when="In the last 2–3 weeks before your CPSS exam (your plan suggests dates)." why="Timed papers across every standard rehearse the real exam." />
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
