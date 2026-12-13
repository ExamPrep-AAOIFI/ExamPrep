import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { Notice } from "@/components/learning/notice";
import { LessonCard } from "@/components/study/lesson-card";
import { ProgressMeter } from "@/components/study/progress-meter";
import { Button } from "@/components/ui/button";
import type { LessonMeta } from "@/lib/content/types";
import { routes } from "@/lib/content/routes";
import { getPathProgress, nextLesson, type LessonProgress } from "@/lib/learning/progress";

/*
 * A standard's learning path: progress, a "continue" button and the lessons
 * in order with their status. StandardPath reads the student's progress
 * (per request, inside <Suspense>); StandardPathView without progress is the
 * static fallback.
 */

export async function StandardPath({
  slug,
  lessons,
}: {
  slug: string;
  lessons: LessonMeta[];
}) {
  const progress = await getPathProgress(slug);
  let notice: React.ReactNode = null;
  if (!progress.user) {
    notice = (
      <Notice>
        <Link href="/login" className="font-semibold underline underline-offset-4">
          Log in
        </Link>{" "}
        to take the lesson quizzes and save your progress.
      </Notice>
    );
  } else if (!progress.available) {
    notice = (
      <Notice tone="warning">
        Your progress could not be loaded. (The learning progress migration may
        not have been run yet.)
      </Notice>
    );
  }
  return (
    <StandardPathView slug={slug} lessons={lessons} progress={progress.lessons} notice={notice} />
  );
}

export function StandardPathView({
  slug,
  lessons,
  progress,
  notice,
}: {
  slug: string;
  lessons: LessonMeta[];
  progress?: LessonProgress[];
  notice?: React.ReactNode;
}) {
  const passed = progress?.filter((l) => l.status === "passed").length ?? 0;
  const mastery = progress?.length
    ? progress.reduce((sum, l) => sum + (l.bestScore ?? 0), 0) / progress.length
    : 0;
  const next = progress ? nextLesson(progress) : undefined;
  const nextPosition = next?.position ?? (progress ? undefined : 1);

  return (
    <>
      <section
        aria-label="Your progress"
        className="mt-8 grid gap-6 rounded-xl border border-border bg-card p-5 shadow-soft sm:grid-cols-2 sm:gap-8 md:p-6"
      >
        <ProgressMeter
          label="Lessons passed"
          value={lessons.length ? (passed / lessons.length) * 100 : 0}
          description={`${passed} of ${lessons.length} lessons passed.`}
        />
        <ProgressMeter
          label="Mastery"
          tone="gold"
          value={mastery * 100}
          description="Your best quiz scores, across all lessons."
        />
      </section>

      {notice ? <div className="mt-6">{notice}</div> : null}

      {nextPosition ? (
        <Button asChild size="lg" className="mt-6 w-full sm:w-auto">
          <Link href={routes.lesson(slug, nextPosition)}>
            {nextPosition === 1 && next?.status !== "in_progress"
              ? "Start Lesson 1"
              : `Continue: Lesson ${nextPosition}`}
            <ArrowRight aria-hidden />
          </Link>
        </Button>
      ) : null}

      <section aria-labelledby="lessons-heading" className="mt-14">
        <h2 id="lessons-heading" className="text-2xl font-semibold tracking-tight">
          Learning path
        </h2>
        <p className="mt-2 text-[0.9375rem] text-muted-foreground">
          Pass each lesson&apos;s quiz to unlock the next. Locked lessons open in
          Preview.
        </p>
        <ol className="relative mt-5 grid gap-4 before:absolute before:top-6 before:bottom-6 before:left-[2.25rem] before:w-px before:bg-border sm:before:left-[2.5rem]">
          {lessons.map((lesson, i) => (
            <li key={lesson.id} className="relative">
              <LessonCard
                href={routes.lesson(slug, i + 1)}
                position={i + 1}
                lesson={lesson}
                status={progress?.[i]?.status}
              />
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
