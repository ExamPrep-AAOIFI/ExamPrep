import { CircleCheck, Clock } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ActivityTracker } from "@/components/learning/activity-tracker";
import { LessonGate, LessonQuizPanel } from "@/components/learning/lesson-access";
import {
  CardDeck,
  CardNav,
  CardStage,
  PageModeOnly,
} from "@/components/study/card-deck";
import { LessonAnnotations, type AnnotationTerm } from "@/components/study/annotations";
import { ClauseChip } from "@/components/study/clause-chip";
import { LessonMarkdown } from "@/components/study/lesson-markdown";
import { LessonPager } from "@/components/study/lesson-pager";
import { LessonToc } from "@/components/study/lesson-toc";
import { LessonMarksProvider } from "@/components/study/lesson-marks";
import { LessonTabBar } from "@/components/study/lesson-tab-bar";
import { ReadingTip } from "@/components/study/reading-tip";
import { lessonParams, loadLessonPage } from "@/lib/content/lesson-page";
import { getClauseRefData } from "@/lib/content/clause-refs";
import { getExpressions, getLessons, getTerms, WORDS_SLUG } from "@/lib/content/load";
import { NewTermsList, type NewTerm } from "@/components/study/new-terms";
import { routes } from "@/lib/content/routes";

const ARTICLE_ID = "lesson-article";

/** The standard's terms, with the words that count as each one in the text (tap a term). */
function annotationTerms(slug: string): AnnotationTerm[] {
  return getTerms(slug).map((t) => {
    const base = t.term.replace(/\s*\(.*\)\s*$/, "").replace(/^['’ʿ]/, "").trim();
    const inner = /\(([^)]+)\)/.exec(t.term)?.[1]?.trim();
    const surfaces = [...new Set([base, inner, ...t.search].filter((s): s is string => !!s && s.length >= 4))];
    return {
      kind: "term" as const,
      home: t.home ?? slug,
      id: t.id,
      term: t.term,
      arabic: t.arabic,
      meaning: t.meaning,
      example: t.example,
      clauses: t.clauses,
      surfaces,
    };
  });
}

/** Real-world expressions (content/expressions.yaml), tappable like terms. */
function annotationExpressions(): AnnotationTerm[] {
  return getExpressions().map((e) => ({
    kind: "expression" as const,
    home: WORDS_SLUG,
    id: e.id,
    term: e.term,
    meaning: e.meaning,
    example: e.example,
    clauses: [],
    surfaces: e.search.filter((s) => s.length >= 4),
  }));
}

const fold = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const escape = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Whether any of the words appears in the folded text as a whole word. */
function mentions(text: string, words: string[]): boolean {
  return words.some((w) => new RegExp(`(?<![\\p{L}\\p{N}])${escape(fold(w))}(?![\\p{L}\\p{N}])`, "u").test(text));
}

/**
 * Terms and expressions that come up for the first time in this lesson: used
 * in its text and in no earlier lesson of the standard.
 */
function newTermsOf(slug: string, position: number, words: AnnotationTerm[]): NewTerm[] {
  const lessons = getLessons(slug);
  const here = fold(lessons[position - 1]?.body ?? "");
  const before = fold(lessons.slice(0, position - 1).map((l) => l.body).join("\n"));
  return words
    .filter((w) => w.surfaces.length && mentions(here, w.surfaces) && !mentions(before, w.surfaces))
    .map((w) => ({ kind: w.kind, home: w.home, id: w.id, term: w.term }));
}

export function generateStaticParams() {
  return lessonParams();
}

export async function generateMetadata({
  params,
}: PageProps<"/standards/[standard]/lessons/[lesson]">): Promise<Metadata> {
  const { standard, lesson } = await params;
  const data = loadLessonPage(standard, lesson);
  return data
    ? { title: `Lesson ${data.position}: ${data.lesson.title} · ${data.standard.label}` }
    : {};
}

export default async function LessonPage({
  params,
}: PageProps<"/standards/[standard]/lessons/[lesson]">) {
  const { standard: slug, lesson: lessonParam } = await params;
  const data = loadLessonPage(slug, lessonParam);
  if (!data) notFound();
  const { standard, lesson, position, total, previous, next } = data;
  const words = [...annotationTerms(slug), ...annotationExpressions()];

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

  // The opening card: title, a grey meta line, the clauses it covers and
  // "Lesson objectives"; the lesson's own overview card (exam focus,
  // links) follows.
  const overview = (
    <>
      <header>
        <h1 className="text-[1.875rem] leading-[1.15] font-semibold tracking-tight md:text-[2.25rem]">
          {lesson.title}
        </h1>
        <p className="mt-3 flex flex-wrap items-center gap-x-1.5 text-[0.9375rem] text-muted-foreground">
          <span>
            Lesson {position} of {total}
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
      endOfLesson={<NewTermsList items={newTermsOf(slug, position, words)} />}
    >
      <LessonMarksProvider standard={slug} lesson={position}>
      <ActivityTracker />
      <LessonTabBar
        slug={slug}
        standardLabel={standard.label}
        position={position}
        total={total}
        title={lesson.title}
        active="learn"
        toc={lesson.toc}
        articleId={ARTICLE_ID}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 animate-fade-in px-4 sm:px-6">
        <div className="lg:grid lg:grid-cols-[minmax(0,65ch)_14rem] lg:justify-center lg:gap-16 xl:gap-24">
          <article
            id={ARTICLE_ID}
            className="mx-auto flex min-h-[calc(100dvh-6.5rem)] max-w-[65ch] min-w-0 flex-col pt-8 md:pt-12 lg:mx-0"
          >
            {/* Locked lessons show only their title, objectives and how to unlock. */}
            <Suspense fallback={<LessonLoading />}>
              <LessonGate slug={slug} position={position} total={total} lesson={lesson}>
            <ReadingTip />
            <CardStage>
              <LessonMarkdown markdown={lesson.body} />
            </CardStage>
            <LessonAnnotations standard={slug} lesson={position} articleId={ARTICLE_ID} terms={words} refs={{ current: standard.number, standards: getClauseRefData() }} />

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
                  lockableNext={Boolean(next)}
                />
              </div>
            </PageModeOnly>

            {/* Pushes Back / Next to the bottom of short cards. */}
            <div className="flex-1" />
            <CardNav />
              </LessonGate>
            </Suspense>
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

/** While the lesson checks whether this visitor may read it. */
function LessonLoading() {
  return (
    <div aria-hidden className="space-y-4">
      <div className="h-9 w-4/5 animate-pulse rounded-lg bg-muted" />
      <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
      <div className="mt-8 h-4 w-full animate-pulse rounded bg-muted" />
      <div className="h-4 w-11/12 animate-pulse rounded bg-muted" />
      <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
    </div>
  );
}
