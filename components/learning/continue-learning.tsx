import { Trophy } from "lucide-react";
import Link from "next/link";

import { ListGroup, ListRow } from "@/components/ui/list-row";
import { PageSection } from "@/components/ui/page";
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
    <PageSection id="continue" title="Continue learning">
      <ListGroup>
        {next ? (
          <ListRow
            href={routes.lesson(slug, next.position)}
            icon={next.position}
            tone="primary"
            title={next.title}
            details={`${label} · Lesson ${next.position} · ${LESSON_STATUS_LABELS[next.status]}`}
          />
        ) : passed === total ? (
          <ListRow
            icon={<Trophy />}
            tone="valid"
            title={`You have passed every ${label} lesson`}
            details="Revise with the key points and terms."
          />
        ) : null}
        <li className="space-y-2 px-4 py-3">
          <div className="flex items-baseline justify-between gap-4 text-sm">
            <span id="home-progress" className="font-medium text-heading">
              {label} progress
            </span>
            <span className="text-muted-foreground tabular-nums">
              {passed} of {total} lessons passed
            </span>
          </div>
          <Progress value={(passed / total) * 100} aria-labelledby="home-progress" />
          {!signedIn ? (
            <p className="pt-1 text-sm text-muted-foreground">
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
        </li>
      </ListGroup>
    </PageSection>
  );
}
