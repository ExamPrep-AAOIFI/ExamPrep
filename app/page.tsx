import { ChartColumn } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import {
  ContinueLearning,
  ContinueLearningView,
} from "@/components/learning/continue-learning";
import { AccountDeletedNotice } from "@/components/account-deleted-notice";
import { HomeExamCountdown } from "@/components/profile/home-exam-countdown";
import { StandardRow } from "@/components/study/standard-card";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { PageSection, PageShell } from "@/components/ui/page";
import { Button } from "@/components/ui/button";
import { getLessons, getStandards } from "@/lib/content/load";
import { getCurrentUser } from "@/lib/auth/profile";
import { getStreak } from "@/lib/profile/data";

export default function Home() {
  const standards = getStandards();
  const first = standards[0];

  return (
    <PageShell className="md:pt-16">
      <Suspense fallback={null}>
        <AccountDeletedNotice />
      </Suspense>
      <section className="space-y-3">
        <p className="text-sm font-semibold tracking-[0.14em] text-primary uppercase">
          AAOIFI CPSS exam prep
        </p>
        <h1 className="text-[2.25rem] leading-[1.1] font-semibold tracking-tight md:text-[2.75rem]">
          Shari&apos;ah Standards, made clear.
        </h1>
        <p className="max-w-xl text-lg leading-relaxed text-muted-foreground">
          Short lessons in plain English, with clause references, worked
          examples and quick revision pages.
        </p>
      </section>

      <Suspense fallback={null}>
        <HomeExamCountdown />
      </Suspense>

      {first ? (
        <div>
          {/* Progress is per student, so it streams in. */}
          <Suspense
            fallback={
              <ContinueLearningView
                slug={first.slug}
                label={first.label}
                total={getLessons(first.slug).length}
                passed={0}
                signedIn
              />
            }
          >
            <ContinueLearning slug={first.slug} />
          </Suspense>
        </div>
      ) : null}

      <Suspense fallback={null}>
        <ProgressLink />
      </Suspense>

      <PageSection id="standards" title="Standards">
        <ListGroup>
          {standards.map((s) => (
            <StandardRow key={s.slug} standard={s} />
          ))}
        </ListGroup>
      </PageSection>

      <section aria-label="Your account" className="mt-10 border-t border-border/70 pt-6">
        {/* Who is signed in is only known per request, so it streams in. */}
        <Suspense fallback={<div className="h-12" aria-hidden />}>
          <AccountActions />
        </Suspense>
      </section>
    </PageShell>
  );
}

/** "Your progress", for signed-in students. */
async function ProgressLink() {
  const user = await getCurrentUser();
  if (!user) return null;
  const { streak } = await getStreak(user);
  return (
    <ListGroup className="mt-6">
      <ListRow
        href="/progress"
        icon={<ChartColumn />}
        tone="gold"
        title="Your progress"
        details={`${streak.current}-day streak · ${streak.freezes} freeze${streak.freezes === 1 ? "" : "s"} · this week, weak areas`}
      />
    </ListGroup>
  );
}

async function AccountActions() {
  const user = await getCurrentUser();

  if (user) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-lg font-medium [overflow-wrap:anywhere]">
          Hi, {user.displayName}
        </p>
        <Button asChild variant="outline" size="lg">
          <Link href="/profile">Profile</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-muted-foreground">Log in or create an account.</p>
      <div className="grid grid-cols-2 gap-3">
        <Button asChild size="lg">
          <Link href="/login">Log in</Link>
        </Button>
        <Button asChild variant="outline" size="lg">
          <Link href="/signup">Sign up</Link>
        </Button>
      </div>
    </div>
  );
}
