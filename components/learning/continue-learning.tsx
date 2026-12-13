import { ArrowRight, Trophy } from "lucide-react";
import Link from "next/link";

import { Progress } from "@/components/ui/progress";
import { getLessonMetas, getStandard } from "@/lib/content/load";
import { routes } from "@/lib/content/routes";
import { getPathProgress, nextLesson } from "@/lib/learning/progress";
import { LESSON_STATUS_LABELS } from "@/lib/learning/types";

/**
 * Home: the next lesson to study and progress through a standard. Reads
 * the student's progress, so render it inside <Suspense>.
 */
export async function ContinueLearning({ slug }: { slug: string }) {
  const standard = getStandard(slug);
  const lessons = getLessonMetas(slug);
  if (!standard || lessons.length === 0) return null;
  const progress = await getPathProgress(slug);
  const next = nextLesson(progress.lessons);
  const lesson = next ? lessons[next.position - 1] : undefined;

  return (
    <ContinueLearningView
      slug={slug}
      label={standard.label}
      total={lessons.length}
      passed={progress.passed}
      next={next && lesson ? { position: next.position, title: lesson.title, status: next.status } : undefined}
      signedIn={Boolean(progress.user)}
    />
  );
}

/** Also the static fallback, before progress has loaded. */
export function ContinueLearningView({
  slug,
  label,
  total,
  passed,
  next,
  signedIn,
}: {
  slug: string;
  label: string;
  total: number;
  passed: number;
  next?: { position: number; title: string; status: "ready" | "in_progress" | "locked" | "passed" };
  signedIn: boolean;
}) {
  return (
    <section
      aria-labelledby="continue-heading"
      className="rounded-xl border border-border bg-card p-5 shadow-soft md:p-6"
    >
      <h2
        id="continue-heading"
        className="font-sans text-sm font-semibold tracking-[0.12em] text-primary uppercase"
      >
        Continue learning
      </h2>

      {next ? (
        <Link
          href={routes.lesson(slug, next.position)}
          className="group mt-3 flex min-h-16 items-center gap-4 rounded-lg border border-primary/30 bg-secondary/50 px-4 py-3 transition-colors hover:border-primary/60"
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary font-serif text-lg font-semibold text-primary-foreground tabular-nums">
            {next.position}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm text-muted-foreground">
              {label} · Lesson {next.position} · {LESSON_STATUS_LABELS[next.status]}
            </span>
            <span className="mt-0.5 block font-serif text-[1.125rem] leading-snug font-semibold text-heading">
              {next.title}
            </span>
          </span>
          <ArrowRight
            aria-hidden
            className="size-5 shrink-0 text-primary transition-transform group-hover:translate-x-0.5"
          />
        </Link>
      ) : passed === total ? (
        <p className="mt-3 flex items-center gap-2 font-medium text-valid-strong">
          <Trophy aria-hidden className="size-5" />
          You have passed every {label} lesson.
        </p>
      ) : null}

      <div className="mt-5 space-y-2">
        <div className="flex items-baseline justify-between gap-4">
          <span id="home-progress" className="text-[0.9375rem] font-semibold">
            {label} progress
          </span>
          <span className="text-[0.9375rem] text-muted-foreground tabular-nums">
            {passed} of {total} lessons passed
          </span>
        </div>
        <Progress value={(passed / total) * 100} aria-labelledby="home-progress" />
      </div>

      {!signedIn ? (
        <p className="mt-4 text-sm text-muted-foreground">
          <Link href="/signup" className="font-semibold text-primary underline-offset-4 hover:underline">
            Sign up
          </Link>{" "}
          or{" "}
          <Link href="/login" className="font-semibold text-primary underline-offset-4 hover:underline">
            log in
          </Link>{" "}
          to save your progress.
        </p>
      ) : null}
    </section>
  );
}
