import { ClipboardCheck, Lock } from "lucide-react";
import Link from "next/link";

import { LessonStatusBadge } from "@/components/learning/lesson-status-badge";
import { Notice } from "@/components/learning/notice";
import { Button } from "@/components/ui/button";
import { LessonTabLink } from "@/components/study/lesson-tabs";
import { routes } from "@/lib/content/routes";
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
  if (lesson.status === "locked") {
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
      data-quiz-status={progress.user ? lesson.status : "signed-out"}
      aria-labelledby="lesson-quiz-heading"
      className="mt-10 scroll-mt-28 rounded-xl border border-border bg-card p-5 shadow-soft md:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="lesson-quiz-heading" className="text-xl font-semibold tracking-tight">
          Lesson quiz
        </h2>
        <LessonStatusBadge status={lesson.status} />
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
  const { lesson } = await lessonStatus(slug, position);
  if (!lesson || lesson.status === "locked") return null;
  return (
    <LessonTabLink href={routes.quiz(slug, position)} active={active}>
      Quiz
    </LessonTabLink>
  );
}
