import { CalendarCheck, CircleX, ClipboardCheck, Dumbbell, Layers, LibraryBig, LogIn } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { Notice } from "@/components/learning/notice";
import { Button } from "@/components/ui/button";
import { IconTile, ListGroup, ListRow } from "@/components/ui/list-row";
import { PageSection, PageShell } from "@/components/ui/page";
import { getCurrentUser } from "@/lib/auth/profile";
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
      <h1 className="text-[2rem] leading-tight font-semibold tracking-tight">Practice</h1>
      <p className="mt-1.5 text-[0.9375rem] text-muted-foreground">
        Keep what you have learned fresh: a short review each day, flashcards, practice quizzes and mock exams.
      </p>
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
      <section aria-labelledby="mock-heading" className="surface mt-8 p-4 md:p-5">
        <div className="flex items-start gap-4">
          <IconTile tone="gold" size="lg">
            <ClipboardCheck />
          </IconTile>
          <div className="min-w-0 flex-1">
            <h2 id="mock-heading" className="text-xl font-semibold">
              Mock exam
            </h2>
            <p className="mt-1 text-[0.9375rem] text-muted-foreground">
              Your main CPSS rehearsal: questions across every standard, timed like the real exam, graded at the end.
            </p>
          </div>
        </div>
        <Button asChild size="lg" className="mt-4 w-full sm:w-auto">
          <Link href={practiceRoutes.mock}>Go to mock exams</Link>
        </Button>
      </section>

      <PageSection id="review" title="Daily review">
        <ListGroup>
          <ListRow
            href={due > 0 ? practiceRoutes.review : undefined}
            icon={<CalendarCheck />}
            tone={due > 0 ? "primary" : "valid"}
            title={due > 0 ? "Start today's review" : "Nothing due today"}
            details={
              due > 0
                ? `${plural(today, "item")} today · ${plural(s.dueQuestions, "question")} and ${plural(s.dueTerms, "card")} due`
                : "Questions you get wrong in a quiz come back here"
            }
          />
          <ListRow
            href={mistakes > 0 ? practiceRoutes.mistakes : undefined}
            icon={<CircleX />}
            tone={mistakes > 0 ? "gold" : "muted"}
            title="My mistakes"
            details={
              mistakes > 0
                ? `${plural(mistakes, "question")} to get right twice in a row`
                : "Wrong answers from quizzes and mock exams land here"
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

      <PageSection id="flashcards" title="Flashcards">
        {s.deckSize > 0 ? (
          <ListGroup>
            <ListRow
              href={practiceRoutes.flashcards()}
              icon={<LibraryBig />}
              tone={s.deckDue > 0 ? "primary" : "soft"}
              title={s.deckDue > 0 ? "Study due cards" : "All cards reviewed"}
              details={`${plural(s.deckDue, "card")} due · ${plural(s.deckSize, "term")} from ${plural(s.startedLessons, "lesson")}`}
            />
            <ListRow
              href={practiceRoutes.flashcards("browse")}
              icon={<Layers />}
              tone="muted"
              title="Browse all"
              details="Flip through every card, without scheduling"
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

      <PageSection id="quiz" title="Practice quiz">
        <ListGroup>
          {s.passedLessons > 0 ? (
            <ListRow
              href={practiceRoutes.setup()}
              icon={<Dumbbell />}
              tone="primary"
              title="New practice quiz"
              details={`Choose from ${plural(s.passedLessons, "passed lesson")} · 10, 15 or 20 questions`}
            />
          ) : (
            <ListRow
              href="/learn"
              icon={<Dumbbell />}
              tone="muted"
              title="Pass a lesson quiz first"
              details="Practice quizzes use lessons you have passed"
            />
          )}
        </ListGroup>
        <p className="mt-3 px-1 text-sm text-muted-foreground">Practice never changes your lesson progress.</p>
      </PageSection>

    </>
  );
}
