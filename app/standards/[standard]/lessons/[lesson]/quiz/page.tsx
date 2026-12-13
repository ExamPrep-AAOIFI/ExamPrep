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
import { getLesson, getStandard } from "@/lib/content/load";
import { routes } from "@/lib/content/routes";
import {
  getOpenAttempt,
  readProgressRows,
  toQuestionViews,
} from "@/lib/learning/attempts";
import { computeStatuses } from "@/lib/learning/progress";
import { PASS_MARK, QUESTIONS_PER_ATTEMPT } from "@/lib/learning/settings";
import { createAdminClient, MISSING_SECRET_MESSAGE } from "@/lib/supabase/admin";

import { startQuiz } from "./actions";

export const metadata: Metadata = {
  title: "Lesson quiz",
};

/*
 * The lesson quiz. Signed-in users only (proxy.ts, and checked again
 * here). Questions are drawn and graded on the server; the browser only
 * gets prompts and option texts.
 */
export default function QuizPage({
  params,
  searchParams,
}: PageProps<"/standards/[standard]/lessons/[lesson]/quiz">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 pt-6 sm:px-6 md:pt-10">
      <ActivityTracker />
      <Suspense
        fallback={
          <p className="text-muted-foreground" role="status">
            Loading the quiz…
          </p>
        }
      >
        <Quiz params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Quiz({
  params,
  searchParams,
}: Pick<PageProps<"/standards/[standard]/lessons/[lesson]/quiz">, "params" | "searchParams">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { standard: slug, lesson: lessonParam } = await params;
  const position = Number(lessonParam);
  const standard = getStandard(slug);
  const found = Number.isInteger(position) ? getLesson(slug, position) : undefined;
  if (!standard || !found) notFound();
  const { error } = await searchParams;

  const back = (
    <BackLink href={routes.lesson(slug, position)}>Lesson {position}</BackLink>
  );

  const db = createAdminClient();
  if (!db) {
    return (
      <>
        {back}
        <Notice tone="warning" className="mt-6">
          {MISSING_SECRET_MESSAGE}
        </Notice>
      </>
    );
  }

  let state: Awaited<ReturnType<typeof load>>;
  try {
    state = await load(db, user.id, slug, position, found.total);
  } catch (e) {
    console.error(e);
    return (
      <>
        {back}
        <Notice tone="warning" className="mt-6" title="The quiz could not be loaded">
          Progress tables may be missing: run the learning progress migration
          in the Supabase SQL Editor (see CLAUDE.md).
        </Notice>
      </>
    );
  }

  if (state.status === "locked") {
    return (
      <>
        {back}
        <Notice className="mt-6" title="This quiz is locked">
          Pass the Lesson {position - 1} quiz to unlock it. You can still read
          Lesson {position} in Preview.
        </Notice>
        <Button asChild size="lg" className="mt-6 self-start">
          <Link href={routes.standard(slug)}>Back to the learning path</Link>
        </Button>
      </>
    );
  }

  if (state.attempt) {
    return (
      <>
        <div className="mb-6 flex items-center justify-between gap-3">
          {back}
          <p className="truncate font-serif text-[0.9375rem] font-semibold text-heading">
            {found.lesson.title}
          </p>
        </div>
        <QuizForm attemptId={state.attempt.id} questions={toQuestionViews(state.attempt)} />
      </>
    );
  }

  return (
    <>
      {back}
      <section className="mt-6 animate-fade-in rounded-xl border border-border bg-card p-6 shadow-soft md:p-8">
        <span className="grid size-12 place-items-center rounded-xl bg-gold-soft text-gold-strong">
          <ClipboardCheck aria-hidden className="size-6" />
        </span>
        <p className="mt-5 text-sm font-semibold tracking-[0.12em] text-primary uppercase">
          {standard.label} · Lesson {position} quiz
        </p>
        <h1 className="mt-2 text-[1.75rem] leading-tight font-semibold tracking-tight md:text-[2rem]">
          {found.lesson.title}
        </h1>
        <ul className="mt-5 space-y-2 text-[1.0625rem] leading-snug">
          <li>{QUESTIONS_PER_ATTEMPT} questions, drawn fresh for each attempt.</li>
          <li>
            Score {Math.round(PASS_MARK * 100)}% or more to pass
            {found.next ? " and unlock the next lesson" : ""}.
          </li>
          <li>You see the answers, notes and difficulty when you submit.</li>
        </ul>
        {state.bestScore != null ? (
          <p className="mt-4 text-sm text-muted-foreground">
            Your best so far: {Math.round(state.bestScore * 100)}%
          </p>
        ) : null}
        {error ? (
          <Notice tone="warning" className="mt-5">
            {error === "setup"
              ? MISSING_SECRET_MESSAGE
              : "The quiz could not be started. Please try again."}
          </Notice>
        ) : null}
        <form action={startQuiz.bind(null, slug, position)} className="mt-6">
          <StartQuizButton className="w-full sm:w-auto">Start the quiz</StartQuizButton>
        </form>
      </section>
    </>
  );
}

async function load(
  db: NonNullable<ReturnType<typeof createAdminClient>>,
  userId: string,
  slug: string,
  position: number,
  total: number,
) {
  const rows = await readProgressRows(db, userId, slug);
  const { status, bestScore } = computeStatuses(total, rows)[position - 1];
  const attempt = status === "locked" ? null : await getOpenAttempt(db, userId, slug, position);
  return { status, bestScore, attempt };
}
