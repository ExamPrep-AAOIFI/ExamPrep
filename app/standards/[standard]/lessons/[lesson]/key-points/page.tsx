import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";

import { LessonGate } from "@/components/learning/lesson-access";
import Link from "next/link";
import { notFound } from "next/navigation";

import { KeyPointSectionCard } from "@/components/study/key-point-section";
import { LessonTabBar } from "@/components/study/lesson-tab-bar";
import { getKeyPoints } from "@/lib/content/load";
import { lessonParams, loadLessonPage } from "@/lib/content/lesson-page";
import { keyPointsForLesson } from "@/lib/content/lesson-scope";
import { routes } from "@/lib/content/routes";

export function generateStaticParams() {
  return lessonParams();
}

export async function generateMetadata({
  params,
}: PageProps<"/standards/[standard]/lessons/[lesson]/key-points">): Promise<Metadata> {
  const { standard, lesson } = await params;
  const data = loadLessonPage(standard, lesson);
  return data ? { title: `Key points · Lesson ${data.position} · ${data.standard.label}` } : {};
}

export default async function LessonKeyPointsPage({
  params,
}: PageProps<"/standards/[standard]/lessons/[lesson]/key-points">) {
  const { standard: slug, lesson: lessonParam } = await params;
  const data = loadLessonPage(slug, lessonParam);
  if (!data) notFound();
  const { standard, lesson, position, total } = data;

  const all = getKeyPoints(slug);
  // Keep each section's number from the standard's full list.
  const numbered = (all?.sections ?? []).map((section, i) => ({ section, number: i + 1 }));
  const matching = keyPointsForLesson(
    numbered.map((n) => n.section),
    lesson.covers,
  );
  const shown = numbered.filter((n) => matching.includes(n.section));

  return (
    <>
      <LessonTabBar
        slug={slug}
        standardLabel={standard.label}
        position={position}
        total={total}
        title={lesson.title}
        active="key-points"
      />
      <main className="mx-auto w-full max-w-[65ch] flex-1 animate-fade-in px-4 pt-8 pb-24 sm:px-6 md:pt-12">
        <Suspense fallback={null}>
          <LessonGate slug={slug} position={position} total={total} lesson={lesson} compact>
        <h1 className="text-[1.75rem] leading-tight font-semibold md:text-[2rem]">Key points</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          The points from {standard.label} that this lesson covers.
        </p>

        <div className="mt-8">
          {shown.length > 0 ? (
            shown.map(({ section, number }) => (
              <KeyPointSectionCard
                key={section.title}
                slug={slug}
                number={number}
                title={section.title}
                points={section.points}
              />
            ))
          ) : (
            <p className="surface p-4 text-muted-foreground">
              No key points are linked to this lesson yet.
            </p>
          )}
        </div>

        {all ? (
          <Link
            href={routes.keyPoints(slug)}
            className="mt-4 inline-flex min-h-11 items-center gap-1.5 font-medium text-primary underline-offset-4 hover:underline"
          >
            See all {standard.label} key points
            <ArrowRight aria-hidden className="size-4" />
          </Link>
        ) : null}
        </LessonGate>
        </Suspense>
      </main>
    </>
  );
}
