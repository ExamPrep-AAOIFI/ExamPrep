import { CircleCheck, Clock, PencilLine } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { PreviewBanner } from "@/components/admin/preview-banner";
import { BackLink } from "@/components/study/back-link";
import { ClauseChip } from "@/components/study/clause-chip";
import { LessonMarkdown } from "@/components/study/lesson-markdown";
import { PageShell } from "@/components/ui/page";
import { requireStaff } from "@/lib/admin/auth";
import { findPublishItem } from "@/lib/admin/publishing";
import { adminRoutes } from "@/lib/admin/routes";
import { getAllLessons, getAnyStandard } from "@/lib/content/load";

import { AdminLoading } from "../../../../loading-text";

export const metadata: Metadata = { title: "Lesson preview" };

type Props = PageProps<"/admin/preview/[standard]/lessons/[lesson]">;

/*
 * A lesson as students would read it ("Read as one page"), for staff, with
 * its status. Rendered per request after the role check, so unpublished
 * lessons never appear in the prerendered student pages.
 */
export default function PreviewLessonPage({ params }: Props) {
  return (
    <PageShell>
      <Suspense fallback={<AdminLoading />}>
        <PreviewLesson params={params} />
      </Suspense>
    </PageShell>
  );
}

async function PreviewLesson({ params }: Pick<Props, "params">) {
  await requireStaff();
  const { standard: slug, lesson: lessonParam } = await params;
  const position = Number(lessonParam);
  const standard = getAnyStandard(slug);
  const lessons = getAllLessons(slug);
  const lesson = standard && Number.isInteger(position) ? lessons[position - 1] : undefined;
  if (!standard || !lesson) notFound();
  const item = findPublishItem(`content/${standard.folder}/${standard.lessonFiles[position - 1]}`);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <BackLink href={adminRoutes.preview(slug)}>{standard.label}</BackLink>
        <Link
          href={adminRoutes.contentLesson(slug, position)}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-primary hover:bg-secondary/40"
        >
          <PencilLine aria-hidden className="size-4" />
          Edit
        </Link>
      </div>
      <div className="mt-3">
        <PreviewBanner status={lesson.status} visible={item?.visible ?? false} />
      </div>
      <article className="mx-auto mt-8 max-w-[65ch]">
        <header>
          <h1 className="text-[1.875rem] leading-[1.15] font-semibold tracking-tight md:text-[2.25rem]">{lesson.title}</h1>
          <p className="mt-3 flex flex-wrap items-center gap-x-1.5 text-[0.9375rem] text-muted-foreground">
            <span>
              Lesson {position} of {lessons.length}
            </span>
            <span aria-hidden>·</span>
            <span className="inline-flex items-center gap-1">
              <Clock aria-hidden className="size-3.5" />
              About {lesson.estimatedMinutes} min
            </span>
          </p>
          {lesson.covers.length > 0 ? (
            <div className="mt-3 flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
              <span className="mr-1">Covers</span>
              {lesson.covers.map((c) => (
                <ClauseChip key={c} clause={c} />
              ))}
            </div>
          ) : null}
        </header>
        {lesson.goals.length > 0 ? (
          <section aria-labelledby="goals-heading" className="mt-10">
            <h2 id="goals-heading" className="font-sans text-[0.9375rem] font-semibold text-heading">
              Lesson objectives
            </h2>
            <ul className="mt-3 space-y-2.5">
              {lesson.goals.map((goal) => (
                <li key={goal} className="flex gap-3 leading-snug">
                  <CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
                  <span>{goal}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        <div className="mt-10">
          <LessonMarkdown markdown={lesson.body} preview />
        </div>
      </article>
    </>
  );
}
