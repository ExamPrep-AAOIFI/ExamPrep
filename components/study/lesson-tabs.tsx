import Link from "next/link";

import { routes } from "@/lib/content/routes";
import { cn } from "@/lib/utils";

export type LessonTab = "learn" | "key-points" | "terms" | "quiz";

/** One tab link. Exported for the per-student Quiz tab. */
export function LessonTabLink({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex min-h-11 shrink-0 items-center px-3 text-sm font-medium transition-colors first:pl-1",
        "after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full first:after:left-1",
        active
          ? "text-primary after:bg-primary"
          : "text-muted-foreground after:bg-transparent hover:text-foreground",
      )}
    >
      {children}
    </Link>
  );
}

/**
 * Learn · Key points · Terms · Quiz, under the lesson top bar. `quiz` is
 * the Quiz tab, per student (only when the lesson is unlocked), so it is
 * passed in already wrapped in <Suspense>.
 */
export function LessonTabs({
  slug,
  position,
  active,
  quiz,
}: {
  slug: string;
  position: number;
  active: LessonTab;
  quiz?: React.ReactNode;
}) {
  return (
    <nav aria-label="Lesson" className="-mb-px flex items-stretch overflow-x-auto [scrollbar-width:none]">
      <LessonTabLink href={routes.lesson(slug, position)} active={active === "learn"}>
        Learn
      </LessonTabLink>
      <LessonTabLink href={routes.lessonKeyPoints(slug, position)} active={active === "key-points"}>
        Key points
      </LessonTabLink>
      <LessonTabLink href={routes.lessonTerms(slug, position)} active={active === "terms"}>
        Terms
      </LessonTabLink>
      {quiz}
    </nav>
  );
}
