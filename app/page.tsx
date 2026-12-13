import Link from "next/link";
import { Suspense } from "react";

import {
  ContinueLearning,
  ContinueLearningView,
} from "@/components/learning/continue-learning";
import { AccountDeletedNotice } from "@/components/account-deleted-notice";
import { HomeExamCountdown } from "@/components/profile/home-exam-countdown";
import { StandardCard } from "@/components/study/standard-card";
import { Button } from "@/components/ui/button";
import { getLessons, getStandards } from "@/lib/content/load";
import { getCurrentUser } from "@/lib/auth/profile";

export default function Home() {
  const standards = getStandards();
  const first = standards[0];

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 animate-fade-in px-4 pt-12 pb-20 sm:px-6 md:pt-20">
      <Suspense fallback={null}>
        <AccountDeletedNotice />
      </Suspense>
      <section className="space-y-5">
        <p className="text-sm font-semibold tracking-[0.14em] text-primary uppercase">
          AAOIFI CPSS exam prep
        </p>
        <h1 className="text-[2.25rem] leading-[1.1] font-semibold tracking-tight md:text-5xl">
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
        <div className="mt-10">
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

      <section aria-labelledby="standards-heading" className="mt-12">
        <h2 id="standards-heading" className="sr-only">
          Standards
        </h2>
        <ul className="grid gap-4">
          {standards.map((s) => (
            <li key={s.slug}>
              <StandardCard standard={s} lessonCount={getLessons(s.slug).length} />
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Your account" className="mt-12 border-t border-border pt-8">
        {/* Who is signed in is only known per request, so it streams in. */}
        <Suspense fallback={<div className="h-12" aria-hidden />}>
          <AccountActions />
        </Suspense>
      </section>
    </main>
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
