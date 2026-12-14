import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";

import { LessonGate } from "@/components/learning/lesson-access";
import Link from "next/link";
import { notFound } from "next/navigation";

import { LessonTabBar } from "@/components/study/lesson-tab-bar";
import { TermsBrowser } from "@/components/study/terms-browser";
import { getTerms } from "@/lib/content/load";
import { lessonParams, loadLessonPage } from "@/lib/content/lesson-page";
import { termsForLesson } from "@/lib/content/lesson-scope";
import { routes } from "@/lib/content/routes";

export function generateStaticParams() {
  return lessonParams();
}

export async function generateMetadata({
  params,
}: PageProps<"/standards/[standard]/lessons/[lesson]/terms">): Promise<Metadata> {
  const { standard, lesson } = await params;
  const data = loadLessonPage(standard, lesson);
  return data ? { title: `Terms · Lesson ${data.position} · ${data.standard.label}` } : {};
}

export default async function LessonTermsPage({
  params,
}: PageProps<"/standards/[standard]/lessons/[lesson]/terms">) {
  const { standard: slug, lesson: lessonParam } = await params;
  const data = loadLessonPage(slug, lessonParam);
  if (!data) notFound();
  const { standard, lesson, position, total } = data;

  const all = getTerms(slug);
  const terms = termsForLesson(all, lesson.covers);

  return (
    <>
      <LessonTabBar
        slug={slug}
        standardLabel={standard.label}
        position={position}
        total={total}
        title={lesson.title}
        active="terms"
      />
      <main className="mx-auto w-full max-w-3xl flex-1 animate-fade-in px-4 pt-8 pb-24 sm:px-6 md:pt-12">
        <Suspense fallback={null}>
          <LessonGate slug={slug} position={position} total={total} lesson={lesson} compact>
        <h1 className="text-[1.75rem] leading-tight font-semibold md:text-[2rem]">Terms</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          The terms used in this lesson. Search by term, plain spelling or meaning.
        </p>

        <div className="mt-8">
          {terms.length > 0 ? (
            <TermsBrowser terms={terms} standard={slug} standardLabel={standard.label} />
          ) : (
            <p className="surface p-4 text-muted-foreground">
              No terms are linked to this lesson yet.
            </p>
          )}
        </div>

        {all.length > 0 ? (
          <Link
            href={routes.terms(slug)}
            className="mt-6 inline-flex min-h-11 items-center gap-1.5 font-medium text-primary underline-offset-4 hover:underline"
          >
            See all {standard.label} terms
            <ArrowRight aria-hidden className="size-4" />
          </Link>
        ) : null}
        </LessonGate>
        </Suspense>
      </main>
    </>
  );
}
