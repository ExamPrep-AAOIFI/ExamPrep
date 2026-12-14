import { ClipboardCheck, Lock } from "lucide-react";
import Link from "next/link";

import { LessonStatusBadge } from "@/components/learning/lesson-status-badge";
import { Notice } from "@/components/learning/notice";
import { Button } from "@/components/ui/button";
import { LessonTabLink } from "@/components/study/lesson-tabs";
import { routes } from "@/lib/content/routes";
import { profileRoutes } from "@/lib/profile/routes";
import { getPathProgress } from "@/lib/learning/progress";
import { previousStandard } from "@/lib/learning/standard-access";
import { PASS_MARK, QUESTIONS_PER_ATTEMPT } from "@/lib/learning/settings";

/*
 * Per-student parts of the (static) lesson page. Each reads the student's
 * progress, so render them inside <Suspense>. getPathProgress is cached per
 * request, so the three share one lookup.
 */

async function lessonStatus(slug: string, position: number) {
  const progress = await getPathProgress(slug);
  return { progress, lesson: progress.lessons[position - 1] };
}

/**
 * Whether this lesson is closed to this visitor. Signed-out visitors may read
 * Lesson 1 only; signed-in students need the previous quiz passed (and the
 * standard open). If progress could not be read, nothing is closed.
 */
async function isLessonClosed(slug: string, position: number) {
  const { progress, lesson } = await lessonStatus(slug, position);
  if (!lesson) return { closed: false, progress };
  if (progress.user && !progress.available) return { closed: false, progress };
  return { closed: lesson.status === "locked", progress };
}

type LockedLessonMeta = { title: string; goals: string[]; estimatedMinutes: number };

/**
 * The lesson body for a visitor who may read it; otherwise a locked screen
 * (title, objectives and how to unlock). Render inside <Suspense>.
 */
export async function LessonGate({
  slug,
  position,
  total,
  lesson,
  compact = false,
  children,
}: {
  slug: string;
  position: number;
  total: number;
  lesson: LockedLessonMeta;
  /** For the Key points and Terms tabs: no objectives, a shorter screen. */
  compact?: boolean;
  children: React.ReactNode;
}) {
  const { closed, progress } = await isLessonClosed(slug, position);
  if (!closed) return children;

  let reason: string;
  let action: { href: string; label: string };
  if (!progress.user) {
    reason = `Log in to open Lesson ${position}. Lesson 1 is free to read without an account.`;
    action = { href: "/login", label: "Log in" };
  } else if (!progress.open) {
    const previous = previousStandard(slug);
    reason = `This lesson opens once you pass the ${previous?.label ?? "previous"} standard test.`;
    action = previous
      ? { href: routes.standard(previous.slug), label: `Go to ${previous.label}` }
      : { href: routes.standard(slug), label: "Back to the lessons" };
  } else {
    reason = `This lesson opens when you score at least ${Math.round(PASS_MARK * 100)}% in the Lesson ${position - 1} quiz.`;
    action = { href: routes.lesson(slug, position - 1), label: `Go to Lesson ${position - 1}` };
  }

  return (
    <div className="animate-fade-in pb-20">
      <div className="flex items-center gap-2 text-sm font-semibold tracking-[0.08em] text-muted-foreground uppercase">
        <Lock aria-hidden className="size-4" />
        Locked
      </div>
      {compact ? null : (
        <>
          <h1 className="mt-3 text-[1.875rem] leading-[1.15] font-semibold tracking-tight md:text-[2.25rem]">
            {lesson.title}
          </h1>
          <p className="mt-3 text-[0.9375rem] text-muted-foreground">
            Lesson {position} of {total} · About {lesson.estimatedMinutes} min
          </p>
          {lesson.goals.length > 0 ? (
            <section aria-labelledby="locked-goals" className="mt-8">
              <h2 id="locked-goals" className="font-sans text-[0.9375rem] font-semibold text-heading">
                In this lesson
              </h2>
              <ul className="mt-3 space-y-2.5 text-muted-foreground">
                {lesson.goals.map((goal) => (
                  <li key={goal} className="flex gap-3 leading-snug">
                    <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-border" />
                    <span>{goal}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      )}
      <div className="surface mt-8 p-4 md:p-5">
        <p className="text-heading">{reason}</p>
        <Button asChild size="lg" className="mt-4 w-full sm:w-auto">
          <Link href={action.href}>{action.label}</Link>
        </Button>
      </div>
    </div>
  );
}

/** On the opening card of a locked lesson: what Preview means. */
export async function LessonPreviewNotice({ slug, position }: { slug: string; position: number }) {
  const { progress, lesson } = await lessonStatus(slug, position);
  if (lesson?.status !== "locked") return null;
  const unlock = progress.open
    ? `the Lesson ${position - 1} quiz`
    : `the ${previousStandard(slug)?.label ?? "previous"} standard test`;
  return (
    <Notice className="mb-8" title="Preview">
      This lesson unlocks when you pass {unlock}. You can
      read it now, but reading in Preview doesn&apos;t count towards your
      progress, and its quiz isn&apos;t available yet.
    </Notice>
  );
}

/** The quiz panel on the summary card. */
export async function LessonQuizPanel({ slug, position }: { slug: string; position: number }) {
  const { progress, lesson } = await lessonStatus(slug, position);
  if (!lesson) return null;
  const pass = `${QUESTIONS_PER_ATTEMPT} questions · ${Math.round(PASS_MARK * 100)}% to pass`;

  let body: React.ReactNode;
  if (!progress.pathway) {
    body = (
      <>
        <p className="text-muted-foreground">
          Quizzes, the learning path and your progress are part of the <strong>CPSS exam pathway</strong>. You can keep
          reading every lesson freely.
        </p>
        <Button asChild variant="outline" size="lg" className="mt-4 w-full sm:w-auto">
          <Link href={progress.user ? profileRoutes.goal : "/signup"}>
            {progress.user ? "Join the CPSS pathway" : "Sign up for the CPSS pathway"}
          </Link>
        </Button>
      </>
    );
  } else if (lesson.status === "locked") {
    body = (
      <p className="flex items-start gap-2 text-muted-foreground">
        <Lock aria-hidden className="mt-1 size-4 shrink-0" />
        {progress.open
          ? `Pass the Lesson ${position - 1} quiz to unlock this lesson and its quiz.`
          : `Pass the ${previousStandard(slug)?.label ?? "previous"} standard test to unlock this standard's quizzes.`}
      </p>
    );
  } else if (!progress.user) {
    body = (
      <>
        <p className="text-muted-foreground">{pass}. Log in to take it and save your progress.</p>
        <Button asChild size="lg" className="mt-4 w-full sm:w-auto">
          <Link href="/login">Log in to take the quiz</Link>
        </Button>
      </>
    );
  } else if (lesson.status === "passed") {
    body = (
      <>
        <p className="text-muted-foreground">
          You passed this lesson
          {lesson.bestScore != null ? ` (best ${Math.round(lesson.bestScore * 100)}%)` : ""}.
        </p>
        <Button asChild variant="outline" size="lg" className="mt-4 w-full sm:w-auto">
          <Link href={routes.quiz(slug, position)} prefetch={false}>
            Retake the quiz
          </Link>
        </Button>
      </>
    );
  } else {
    body = (
      <>
        <p className="text-muted-foreground">{pass}.</p>
        <Button asChild size="lg" className="mt-4 w-full sm:w-auto">
          <Link href={routes.quiz(slug, position)} prefetch={false}>
            <ClipboardCheck aria-hidden />
            Take the lesson quiz
          </Link>
        </Button>
      </>
    );
  }

  return (
    <section
      id="lesson-quiz"
      // Read by CardNav: on the last card, "Next" goes to the quiz until it is passed.
      data-quiz-status={!progress.pathway ? "off-pathway" : progress.user ? lesson.status : "signed-out"}
      // Read by the "Next lesson" links: shown locked until the next lesson opens.
      data-next-locked={progress.lessons[position]?.status === "locked" ? "true" : "false"}
      aria-labelledby="lesson-quiz-heading"
      className="mt-10 scroll-mt-28 rounded-xl border border-border bg-card p-5 shadow-soft md:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="lesson-quiz-heading" className="text-xl font-semibold tracking-tight">
          Lesson quiz
        </h2>
        {progress.pathway ? <LessonStatusBadge status={lesson.status} /> : null}
      </div>
      <div className="mt-2">{body}</div>
    </section>
  );
}

/** The Quiz tab under the lesson top bar: only once the lesson is unlocked. */
export async function LessonQuizTab({
  slug,
  position,
  active = false,
}: {
  slug: string;
  position: number;
  active?: boolean;
}) {
  const { lesson, progress } = await lessonStatus(slug, position);
  if (!lesson || lesson.status === "locked" || !progress.pathway) return null;
  return (
    <LessonTabLink href={routes.quiz(slug, position)} active={active}>
      Quiz
    </LessonTabLink>
  );
}
