import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { LessonRow } from "@/components/study/lesson-card";
import { Button } from "@/components/ui/button";
import { ListGroup } from "@/components/ui/list-row";
import { PageSection } from "@/components/ui/page";
import { Progress } from "@/components/ui/progress";
import type { LessonMeta } from "@/lib/content/types";
import { routes } from "@/lib/content/routes";
import { profileRoutes } from "@/lib/profile/routes";
import { getPathProgress, nextLesson, type LessonProgress } from "@/lib/learning/progress";
import { previousStandard } from "@/lib/learning/standard-access";

/*
 * A standard's learning path: the header card (title, counts, progress and
 * one "Continue" button) and "All lessons". StandardPath reads the
 * student's progress (per request, inside <Suspense>); StandardPathView
 * without progress is the static fallback. `header` is the static top of
 * the card (icon, title, counts).
 */

export async function StandardPath({
  slug,
  lessons,
  header,
}: {
  slug: string;
  lessons: LessonMeta[];
  header: React.ReactNode;
}) {
  const progress = await getPathProgress(slug);
  let hint: React.ReactNode = null;
  if (!progress.pathway) {
    hint = (
      <>
        Every lesson is open to read. Quizzes, the learning path and progress are part of the{" "}
        <Link
          href={progress.user ? profileRoutes.goal : "/signup"}
          className="font-semibold text-primary underline-offset-4 hover:underline"
        >
          CPSS exam pathway
        </Link>
        .
      </>
    );
  } else if (!progress.available) {
    hint = "Your progress could not be loaded right now.";
  } else if (!progress.open) {
    const previous = previousStandard(slug);
    hint = `Pass the ${previous?.label ?? "previous"} standard test to unlock these lessons.`;
  }
  return (
    <StandardPathView
      slug={slug}
      lessons={lessons}
      header={header}
      progress={progress.lessons}
      hint={hint}
    />
  );
}

export function StandardPathView({
  slug,
  lessons,
  header,
  progress,
  hint,
  loading = false,
}: {
  /** The static fallback while the student's progress loads: neutral, no button. */
  loading?: boolean;
  slug: string;
  lessons: LessonMeta[];
  header: React.ReactNode;
  progress?: LessonProgress[];
  hint?: React.ReactNode;
}) {
  const passed = progress?.filter((l) => l.status === "passed").length ?? 0;
  const next = progress ? nextLesson(progress) : undefined;
  const nextPosition = loading ? undefined : (next?.position ?? (progress ? undefined : 1));

  return (
    <>
      <section aria-label="Your progress" className="surface p-4 md:p-5">
        {header}
        <div className={header ? "mt-5 space-y-2" : "space-y-2"}>
          <div className="flex items-baseline justify-between gap-4 text-sm">
            <span id="path-progress" className="font-medium text-heading">
              Progress
            </span>
            <span className="text-muted-foreground tabular-nums">
              {loading ? "Loading…" : `${passed} of ${lessons.length} lessons passed`}
            </span>
          </div>
          <Progress
            value={lessons.length ? (passed / lessons.length) * 100 : 0}
            aria-labelledby="path-progress"
          />
        </div>
        {loading ? (
          <div aria-hidden className="mt-5 h-11 w-full animate-pulse rounded-lg bg-muted sm:w-48" />
        ) : nextPosition ? (
          <Button asChild size="lg" className="mt-5 w-full sm:w-auto">
            <Link href={routes.lesson(slug, nextPosition)}>
              {nextPosition === 1 && next?.status !== "in_progress"
                ? "Start Lesson 1"
                : `Continue: Lesson ${nextPosition}`}
              <ArrowRight aria-hidden />
            </Link>
          </Button>
        ) : null}
        {hint ? <p className="mt-3 text-sm text-muted-foreground">{hint}</p> : null}
      </section>

      <PageSection id="lessons" title="All lessons">
        <ListGroup>
          {lessons.map((lesson, i) => (
            <LessonRow
              key={lesson.id}
              href={routes.lesson(slug, i + 1)}
              position={i + 1}
              lesson={lesson}
              status={progress?.[i]?.status}
              bestScore={progress?.[i]?.bestScore}
              loading={loading}
            />
          ))}
        </ListGroup>
      </PageSection>
    </>
  );
}
