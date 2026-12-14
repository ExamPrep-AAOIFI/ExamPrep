import { ClipboardCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { ActivityTracker } from "@/components/learning/activity-tracker";
import { Notice } from "@/components/learning/notice";
import { QuizForm } from "@/components/learning/quiz-form";
import { StartQuizButton } from "@/components/learning/start-quiz-button";
import { BackLink } from "@/components/study/back-link";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/profile";
import { getStandard } from "@/lib/content/load";
import { routes } from "@/lib/content/routes";
import { STANDARD_TEST_PASS_MARK, STANDARD_TEST_QUESTIONS } from "@/lib/learning/settings";
import { standardOpenFor } from "@/lib/learning/standard-access";
import { allLessonsPassed, getOpenTest, testViews } from "@/lib/learning/standard-test";
import { createAdminClient, MISSING_SECRET_MESSAGE } from "@/lib/supabase/admin";

import { startStandardTest, submitStandardTest } from "./actions";

export const metadata: Metadata = {
  title: "Standard test",
};

type Props = PageProps<"/standards/[standard]/test">;

/*
 * The standard test: signed-in students who passed every lesson. Drawn and
 * graded on the server; the browser only gets prompts and option texts.
 */
export default function StandardTestPage({ params, searchParams }: Props) {
  return (
    <>
      <ActivityTracker />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 pt-6 pb-24 sm:px-6 md:pt-10">
        <Suspense
          fallback={
            <p className="text-muted-foreground" role="status">
              Loading the test…
            </p>
          }
        >
          <StandardTest params={params} searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}

async function StandardTest({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { standard: slug } = await params;
  const standard = getStandard(slug);
  if (!standard) notFound();
  const { error } = await searchParams;

  const header = (
    <>
      <BackLink href={routes.standard(slug)}>{standard.label}</BackLink>
      <p className="mt-4 text-sm font-semibold tracking-[0.12em] text-muted-foreground uppercase">
        {standard.label} · Standard test
      </p>
    </>
  );

  const db = createAdminClient();
  if (!db) return (
    <>
      {header}
      <Notice tone="warning" className="mt-4">{MISSING_SECRET_MESSAGE}</Notice>
    </>
  );

  let ready: boolean;
  let open;
  try {
    ready = (await standardOpenFor(db, user.id, slug)) && (await allLessonsPassed(db, user.id, slug));
    open = ready ? await getOpenTest(db, user.id, slug) : null;
  } catch (e) {
    console.error(e);
    return (
      <>
        {header}
        <Notice tone="warning" title="The test could not be loaded" className="mt-4">
          The standard test tables may be missing: run the standard tests migration in the Supabase SQL
          Editor (see CLAUDE.md).
        </Notice>
      </>
    );
  }

  if (!ready) {
    return (
      <>
        {header}
        <Notice title="The standard test isn't open yet" className="mt-4">
          Pass every lesson quiz in {standard.label} to open its standard test.
        </Notice>
        <Button asChild size="lg" className="mt-6 self-start">
          <Link href={routes.standard(slug)}>Back to the learning path</Link>
        </Button>
      </>
    );
  }

  if (open) {
    return (
      <>
        {header}
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">{standard.title}</h1>
        <div className="mt-6">
          <QuizForm attemptId={open.id} questions={testViews(open)} submit={submitStandardTest} />
        </div>
      </>
    );
  }

  return (
    <>
      {header}
      <section aria-labelledby="test-heading" className="surface mt-3 p-4 md:p-5">
        <div className="flex items-center gap-3">
          <ClipboardCheck aria-hidden className="size-6 text-primary" />
          <h1 id="test-heading" className="text-2xl font-semibold tracking-tight">
            {standard.label} standard test
          </h1>
        </div>
        <p className="mt-3 leading-relaxed text-muted-foreground">
          Up to {STANDARD_TEST_QUESTIONS} questions from every lesson of {standard.label} ·{" "}
          {Math.round(STANDARD_TEST_PASS_MARK * 100)}% to pass. Pass it to complete the standard.
          Your answers are checked when you submit.
        </p>
        {error ? (
          <Notice tone="warning" className="mt-5">
            {error === "setup" ? MISSING_SECRET_MESSAGE : "The test could not be started. Please try again."}
          </Notice>
        ) : null}
        <form action={startStandardTest.bind(null, slug)} className="mt-6">
          <StartQuizButton className="w-full sm:w-auto">Start the standard test</StartQuizButton>
        </form>
      </section>
    </>
  );
}
