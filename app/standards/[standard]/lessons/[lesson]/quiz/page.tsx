import { ClipboardCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { ActivityTracker } from "@/components/learning/activity-tracker";
import { Notice } from "@/components/learning/notice";
import { QuizForm } from "@/components/learning/quiz-form";
import { StartQuizButton } from "@/components/learning/start-quiz-button";
import { LessonTabBar } from "@/components/study/lesson-tab-bar";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/profile";
import { getLesson, getStandard } from "@/lib/content/load";
import { routes } from "@/lib/content/routes";
import {
  getOpenAttempt,
  readProgressRows,
  toQuestionViews,
} from "@/lib/learning/attempts";
import { computeStatuses, isOnPathway } from "@/lib/learning/progress";
import { previousStandard, standardOpenFor } from "@/lib/learning/standard-access";
import { profileRoutes } from "@/lib/profile/routes";
import { PASS_MARK, QUESTIONS_PER_ATTEMPT } from "@/lib/learning/settings";
import {
  createAdminClient,
  MISSING_SECRET_MESSAGE,
} from "@/lib/supabase/admin";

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
    <>
      <ActivityTracker />
      <Suspense
        fallback={
          <QuizMain>
            <p className="text-muted-foreground" role="status">
              Loading the quiz…
            </p>
          </QuizMain>
        }
      >
        <Quiz params={params} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Quiz({
  params,
  searchParams,
}: Pick<
  PageProps<"/standards/[standard]/lessons/[lesson]/quiz">,
  "params" | "searchParams"
>) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { standard: slug, lesson: lessonParam } = await params;
  const position = Number(lessonParam);
  const standard = getStandard(slug);
  const found = Number.isInteger(position)
    ? getLesson(slug, position)
    : undefined;
  if (!standard || !found) notFound();
  const { error } = await searchParams;

  // The lesson's top bar and tabs (Quiz active) above every state.
  const shell = (children: React.ReactNode) => (
    <>
      <LessonTabBar
        slug={slug}
        standardLabel={standard.label}
        position={position}
        total={found.total}
        title={found.lesson.title}
        active="quiz"
      />
      <QuizMain>{children}</QuizMain>
    </>
  );

  if (!isOnPathway(user)) {
    return shell(
      <>
        <Notice title="Quizzes are part of the CPSS exam pathway">
          You can read every lesson freely. To take quizzes, follow the learning path and track your progress, choose
          the CPSS exam as your goal.
        </Notice>
        <Button asChild size="lg" className="mt-6 self-start">
          <Link href={profileRoutes.goal}>Join the CPSS pathway</Link>
        </Button>
      </>,
    );
  }

  const db = createAdminClient();
  if (!db) {
    return shell(<Notice tone="warning">{MISSING_SECRET_MESSAGE}</Notice>);
  }

  let state: Awaited<ReturnType<typeof load>>;
  try {
    state = await load(db, user.id, slug, position, found.total);
  } catch (e) {
    console.error(e);
    return shell(
      <Notice tone="warning" title="The quiz could not be loaded">
        Progress tables may be missing: run the learning progress migration in
        the Supabase SQL Editor (see CLAUDE.md).
      </Notice>,
    );
  }

  if (state.status === "locked") {
    return shell(
      <>
        <Notice title="This quiz is locked">
          {state.open
            ? `Pass the Lesson ${position - 1} quiz to unlock it.`
            : `Pass the ${previousStandard(slug)?.label ?? "previous"} standard test to unlock this standard.`}{" "}
          You can still read Lesson {position} in Preview.
        </Notice>
        <Button asChild size="lg" className="mt-6 self-start">
          <Link href={routes.standard(slug)}>Back to the learning path</Link>
        </Button>
      </>,
    );
  }

  if (state.attempt) {
    return shell(
      <QuizForm
        attemptId={state.attempt.id}
        questions={toQuestionViews(state.attempt)}
      />,
    );
  }

  return shell(
    <section className="surface animate-fade-in p-5 md:p-8">
      <span className="grid size-12 place-items-center rounded-xl bg-gold-soft text-gold-strong">
        <ClipboardCheck aria-hidden className="size-6" />
      </span>
      <h1 className="mt-5 text-[1.75rem] leading-tight font-semibold tracking-tight md:text-[2rem]">
        Lesson {position} quiz
      </h1>
      <ul className="mt-5 space-y-2 text-[1.0625rem] leading-snug">
        <li>
          {QUESTIONS_PER_ATTEMPT} questions, drawn fresh for each attempt.
        </li>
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
        <StartQuizButton className="w-full sm:w-auto">
          Start the quiz
        </StartQuizButton>
      </form>
    </section>,
  );
}

function QuizMain({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 pt-8 pb-24 sm:px-6 md:pt-12">
      {children}
    </main>
  );
}

async function load(
  db: NonNullable<ReturnType<typeof createAdminClient>>,
  userId: string,
  slug: string,
  position: number,
  total: number,
) {
  const [rows, open] = await Promise.all([
    readProgressRows(db, userId, slug),
    standardOpenFor(db, userId, slug),
  ]);
  const { status, bestScore } = computeStatuses(total, rows, open)[position - 1];
  const attempt =
    status === "locked"
      ? null
      : await getOpenAttempt(db, userId, slug, position);
  return { status, bestScore, attempt, open };
}
