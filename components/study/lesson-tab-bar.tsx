import { Suspense } from "react";

import { LessonQuizTab } from "@/components/learning/lesson-access";
import { routes } from "@/lib/content/routes";
import type { TocItem } from "@/lib/content/types";

import { LessonTabs, type LessonTab } from "./lesson-tabs";
import { LessonTopBar } from "./lesson-top-bar";

/** The lesson top bar with its tabs, for any of the lesson's tabs. */
export function LessonTabBar({
  slug,
  standardLabel,
  position,
  total,
  title,
  active,
  toc,
  articleId,
}: {
  slug: string;
  standardLabel: string;
  position: number;
  total: number;
  title: string;
  active: LessonTab;
  toc?: TocItem[];
  articleId?: string;
}) {
  return (
    <LessonTopBar
      backHref={routes.standard(slug)}
      backLabel={`${standardLabel} lessons`}
      title={title}
      subline={`${standardLabel} · Lesson ${position} of ${total}`}
      tabs={
        <LessonTabs
          slug={slug}
          position={position}
          active={active}
          quiz={
            // Per student: only once the lesson is unlocked.
            <Suspense fallback={null}>
              <LessonQuizTab slug={slug} position={position} active={active === "quiz"} />
            </Suspense>
          }
        />
      }
      toc={toc}
      articleId={articleId}
    />
  );
}
