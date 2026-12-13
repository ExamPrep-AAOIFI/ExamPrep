import { ClipboardCheck, Eye, Lock } from "lucide-react";
import Link from "next/link";

import { LessonStatusBadge } from "@/components/learning/lesson-status-badge";
import { Notice } from "@/components/learning/notice";
import { Button } from "@/components/ui/button";
import { routes } from "@/lib/content/routes";
import { getPathProgress } from "@/lib/learning/progress";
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

/** "Preview" in the lesson top bar when the lesson is locked. */
export async function LessonPreviewBadge({ slug, position }: { slug: string; position: number }) {
  const { lesson } = await lessonStatus(slug, position);
  if (lesson?.status !== "locked") return null;
  return (
    <span
      title="Preview: this lesson is locked"
      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-gold bg-gold-soft px-1.5 py-0.5 text-xs font-semibold text-gold-strong sm:px-2"
    >
      <Eye aria-hidden className="size-3.5" />
      {/* Icon only on phones, so the lesson title keeps its room. */}
      <span className="sr-only sm:not-sr-only">Preview</span>
    </span>
  );
}

/** On the opening card of a locked lesson: what Preview means. */
export async function LessonPreviewNotice({ slug, position }: { slug: string; position: number }) {
  const { lesson } = await lessonStatus(slug, position);
  if (lesson?.status !== "locked") return null;
  return (
    <Notice className="mb-8" title="Preview">
      This lesson unlocks when you pass the Lesson {position - 1} quiz. You can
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
        Pass the Lesson {position - 1} quiz to unlock this lesson and its quiz.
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
      aria-labelledby="lesson-quiz-heading"
      className="mt-10 rounded-xl border border-border bg-card p-5 shadow-soft md:p-6"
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
