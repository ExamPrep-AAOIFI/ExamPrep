import { Clock, Target } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ActivityTracker } from "@/components/learning/activity-tracker";
import {
  LessonPreviewBadge,
  LessonPreviewNotice,
  LessonQuizPanel,
} from "@/components/learning/lesson-access";

import {
  CardDeck,
  CardNav,
  CardStage,
  PageModeOnly,
} from "@/components/study/card-deck";
import { ClauseChip } from "@/components/study/clause-chip";
import { LessonMarkdown } from "@/components/study/lesson-markdown";
import { LessonPager } from "@/components/study/lesson-pager";
import { LessonToc } from "@/components/study/lesson-toc";
import { LessonMarksProvider } from "@/components/study/lesson-marks";
import { LessonTopBar } from "@/components/study/lesson-top-bar";
import { StatusBadge } from "@/components/study/status-badge";
import { getLesson, getLessons, getStandard, getStandards } from "@/lib/content/load";
import { routes } from "@/lib/content/routes";

const ARTICLE_ID = "lesson-article";

export function generateStaticParams() {
  return getStandards().flatMap((s) =>
    getLessons(s.slug).map((_, i) => ({
      standard: s.slug,
      lesson: String(i + 1),
    })),
  );
}

function load(slug: string, lessonParam: string) {
  const standard = getStandard(slug);
  const position = Number(lessonParam);
  if (!standard || !Number.isInteger(position)) return undefined;
  const found = getLesson(slug, position);
  return found ? { standard, ...found } : undefined;
}

export async function generateMetadata({
  params,
}: PageProps<"/standards/[standard]/lessons/[lesson]">): Promise<Metadata> {
  const { standard, lesson } = await params;
  const data = load(standard, lesson);
  return data
    ? { title: `Lesson ${data.position}: ${data.lesson.title} · ${data.standard.label}` }
    : {};
}

export default async function LessonPage({
  params,
}: PageProps<"/standards/[standard]/lessons/[lesson]">) {
  const { standard: slug, lesson: lessonParam } = await params;
  const data = load(slug, lessonParam);
  if (!data) notFound();
  const { standard, lesson, position, total, previous, next } = data;

  const nextLink = next
    ? {
        href: routes.lesson(slug, position + 1),
        label: "Next lesson",
        title: next.title,
      }
    : {
        href: routes.keyPoints(slug),
        label: "Key points",
        title: `${standard.label} key points`,
      };

  // The opening card: title, goals and time come from the front matter;
  // the lesson's own overview card (exam focus, links) follows.
  const overview = (
    <>
      {/* Per-student parts of this static page stream in. */}
      <Suspense fallback={null}>
        <LessonPreviewNotice slug={slug} position={position} />
      </Suspense>
      <header className="space-y-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
          <span className="font-semibold tracking-[0.12em] text-primary uppercase">
            Lesson {position} of {total}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock aria-hidden className="size-4" />
            About {lesson.estimatedMinutes} min
          </span>
          <StatusBadge status={lesson.status} />
        </div>
        <h1 className="text-[2rem] leading-[1.15] font-semibold tracking-tight md:text-[2.5rem]">
          {lesson.title}
        </h1>
        {lesson.covers.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
            <span className="mr-1">Covers</span>
            {lesson.covers.map((c) => (
              <ClauseChip key={c} clause={c} />
            ))}
          </div>
        ) : null}
      </header>

      {lesson.goals.length > 0 ? (
        <section
          aria-labelledby="goals-heading"
          className="mt-8 rounded-xl border border-border bg-card p-5 shadow-soft md:p-6"
        >
          <h2
            id="goals-heading"
            className="flex items-center gap-2 font-sans text-sm font-semibold tracking-[0.1em] text-gold-strong uppercase"
          >
            <Target aria-hidden className="size-4" />
            By the end of this lesson you can
          </h2>
          <ul className="mt-4 space-y-2.5">
            {lesson.goals.map((goal, i) => (
              <li key={goal} className="flex gap-3 leading-snug">
                <span
                  aria-hidden
                  className="mt-px grid size-6 shrink-0 place-items-center rounded-full bg-gold-soft text-xs font-semibold text-gold-strong tabular-nums"
                >
                  {i + 1}
                </span>
                <span className="pt-0.5">{goal}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );

  return (
    <CardDeck
      cards={lesson.cards}
      overview={overview}
      quiz={
        <Suspense fallback={null}>
          <LessonQuizPanel slug={slug} position={position} />
        </Suspense>
      }
      next={nextLink}
    >
      <LessonMarksProvider standard={slug} lesson={position}>
      <ActivityTracker />
      <LessonTopBar
        backHref={routes.standard(slug)}
        backLabel={standard.label}
        title={lesson.title}
        badge={
          <Suspense fallback={null}>
            <LessonPreviewBadge slug={slug} position={position} />
          </Suspense>
        }
        toc={lesson.toc}
        articleId={ARTICLE_ID}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 animate-fade-in px-4 sm:px-6">
        <div className="lg:grid lg:grid-cols-[minmax(0,36rem)_15rem] lg:justify-center lg:gap-14 xl:gap-20">
          <article
            id={ARTICLE_ID}
            className="mx-auto flex min-h-[calc(100dvh-5.25rem)] max-w-[36rem] min-w-0 flex-col pt-8 md:pt-12 lg:mx-0"
          >
            <CardStage>
              <LessonMarkdown markdown={lesson.body} />
            </CardStage>

            <PageModeOnly>
              <div className="pb-20">
                <LessonPager
                  previous={
                    previous
                      ? {
                          href: routes.lesson(slug, position - 1),
                          label: `Lesson ${position - 1}`,
                          title: previous.title,
                        }
                      : {
                          href: routes.standard(slug),
                          label: `${standard.label} overview`,
                          title: standard.title,
                        }
                  }
                  next={nextLink}
                />
              </div>
            </PageModeOnly>

            {/* Pushes Back / Next to the bottom of short cards. */}
            <div className="flex-1" />
            <CardNav />
          </article>

          {lesson.toc.length > 0 ? (
            <aside className="hidden lg:block">
              <div className="sticky top-24 max-h-[calc(100dvh-7rem)] overflow-y-auto pt-12 pb-8">
                <LessonToc items={lesson.toc} />
              </div>
            </aside>
          ) : null}
        </div>
      </main>
      </LessonMarksProvider>
    </CardDeck>
  );
}
