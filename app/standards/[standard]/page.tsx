import { ArrowRight, Languages, ListChecks } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Arabic } from "@/components/study/arabic";
import { BackLink } from "@/components/study/back-link";
import { LessonCard } from "@/components/study/lesson-card";
import { PageHeader } from "@/components/study/page-header";
import { ProgressMeter } from "@/components/study/progress-meter";
import { StatusBadge } from "@/components/study/status-badge";
import {
  getKeyPoints,
  getLessonMetas,
  getStandard,
  getStandards,
  getTerms,
} from "@/lib/content/load";
import { routes } from "@/lib/content/routes";

export function generateStaticParams() {
  return getStandards().map((s) => ({ standard: s.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/standards/[standard]">): Promise<Metadata> {
  const standard = getStandard((await params).standard);
  return standard ? { title: `${standard.label}: ${standard.title}` } : {};
}

export default async function StandardPage({
  params,
}: PageProps<"/standards/[standard]">) {
  const { standard: slug } = await params;
  const standard = getStandard(slug);
  if (!standard) notFound();

  const lessons = getLessonMetas(slug);
  const keyPoints = getKeyPoints(slug);
  const terms = getTerms(slug);
  const totalMinutes = lessons.reduce((sum, l) => sum + l.estimatedMinutes, 0);

  return (
    <main className="mx-auto w-full max-w-3xl animate-fade-in px-4 pt-6 pb-20 sm:px-6 md:pt-10">
      <BackLink href="/learn">Learn</BackLink>
      <PageHeader
        className="mt-4"
        eyebrow={
          <>
            <Badge className="px-3 py-1 text-[0.8125rem] font-semibold tracking-wide">
              {standard.label}
            </Badge>
            <StatusBadge status={standard.status} />
          </>
        }
        title={standard.title}
        subtitle={
          standard.arabicTitle ? (
            <Arabic className="text-[1.625rem] text-foreground/80">
              {standard.arabicTitle}
            </Arabic>
          ) : null
        }
        meta={
          <span className="flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:gap-x-3">
            {standard.theme ? (
              <span>
                Theme {standard.theme}
                {standard.themeTitle ? `: ${standard.themeTitle}` : ""}
              </span>
            ) : null}
            <span aria-hidden className="hidden text-border sm:inline">
              •
            </span>
            <span>
              {lessons.length} lessons · about {totalMinutes} min of study
            </span>
          </span>
        }
      />

      <section
        aria-label="Your progress"
        className="mt-8 grid gap-6 rounded-xl border border-border bg-card p-5 shadow-soft sm:grid-cols-2 sm:gap-8 md:p-6"
      >
        <ProgressMeter
          label="Learned"
          value={0}
          description="Lessons you have read to the end."
        />
        <ProgressMeter
          label="Mastery"
          tone="gold"
          value={0}
          description="How well you answer the lesson quizzes."
        />
      </section>

      {lessons.length > 0 ? (
        <Button asChild size="lg" className="mt-6 w-full sm:w-auto">
          <Link href={routes.lesson(slug, 1)}>
            Start Lesson 1
            <ArrowRight aria-hidden />
          </Link>
        </Button>
      ) : null}

      <section aria-labelledby="lessons-heading" className="mt-14">
        <h2 id="lessons-heading" className="text-2xl font-semibold tracking-tight">
          Lessons
        </h2>
        <ol className="mt-5 grid gap-4">
          {lessons.map((lesson, i) => (
            <li key={lesson.id}>
              <LessonCard
                href={routes.lesson(slug, i + 1)}
                position={i + 1}
                lesson={lesson}
              />
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="revise-heading" className="mt-14">
        <h2 id="revise-heading" className="text-2xl font-semibold tracking-tight">
          Revise
        </h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {keyPoints ? (
            <ReviseCard
              href={routes.keyPoints(slug)}
              icon={<ListChecks aria-hidden className="size-5" />}
              title="Key points"
              description={`The whole standard on one page, in ${keyPoints.sections.length} short sections.`}
            />
          ) : null}
          {terms.length > 0 ? (
            <ReviseCard
              href={routes.terms(slug)}
              icon={<Languages aria-hidden className="size-5" />}
              title="Terms"
              description={`${terms.length} Arabic and finance terms, with examples and clauses.`}
            />
          ) : null}
        </div>
      </section>
    </main>
  );
}

function ReviseCard({
  href,
  icon,
  title,
  description,
}: {
  href: string;
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <Link
      href={href}
      className="group flex items-start gap-4 rounded-lg border border-border bg-card p-5 shadow-soft transition-[border-color,transform] duration-200 hover:-translate-y-px hover:border-primary/35 active:translate-y-0"
    >
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-gold-soft text-gold-strong">
        {icon}
      </span>
      <span className="min-w-0 flex-1 space-y-1">
        <span className="flex items-center gap-1.5 font-serif text-lg font-semibold text-heading">
          {title}
          <ArrowRight
            aria-hidden
            className="size-4 text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-primary"
          />
        </span>
        <span className="block text-[0.9375rem] leading-snug text-muted-foreground">
          {description}
        </span>
      </span>
    </Link>
  );
}
