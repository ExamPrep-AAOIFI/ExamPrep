import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ReportButton } from "@/components/report/report-button";
import { Badge } from "@/components/ui/badge";
import { BackLink } from "@/components/study/back-link";
import { ClauseText } from "@/components/study/clause-text";
import { PageHeader } from "@/components/study/page-header";
import { StatusBadge } from "@/components/study/status-badge";
import { getKeyPoints, getStandard, getStandards } from "@/lib/content/load";
import { routes } from "@/lib/content/routes";

export function generateStaticParams() {
  return getStandards()
    .filter((s) => s.keyPointsFile)
    .map((s) => ({ standard: s.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/standards/[standard]/key-points">): Promise<Metadata> {
  const standard = getStandard((await params).standard);
  return standard ? { title: `Key points · ${standard.label}` } : {};
}

export default async function KeyPointsPage({
  params,
}: PageProps<"/standards/[standard]/key-points">) {
  const { standard: slug } = await params;
  const standard = getStandard(slug);
  const keyPoints = getKeyPoints(slug);
  if (!standard || !keyPoints) notFound();

  return (
    <main className="mx-auto w-full max-w-3xl animate-fade-in px-4 pt-6 pb-20 sm:px-6 md:pt-10 lg:max-w-5xl">
      <BackLink href={routes.standard(slug)}>
        {standard.label}: {standard.title}
      </BackLink>
      <PageHeader
        className="mt-4"
        eyebrow={
          <>
            <Badge className="px-3 py-1 text-[0.8125rem] font-semibold tracking-wide">
              {standard.label}
            </Badge>
            <StatusBadge status={keyPoints.status} />
          </>
        }
        title="Key points"
        meta="The standard on one page for quick revision. Chips show the clause numbers."
      />

      <div className="mt-10 gap-5 lg:columns-2">
        {keyPoints.sections.map((section, i) => (
          <section
            key={section.title}
            aria-labelledby={`kp-${i}`}
            className="mb-5 break-inside-avoid rounded-xl border border-border bg-card p-5 shadow-soft md:p-6"
          >
            <div className="flex items-start gap-2">
            <h2
              id={`kp-${i}`}
              className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 gap-y-1 pt-1.5 text-[1.25rem] leading-snug font-semibold"
            >
              <span
                aria-hidden
                className="font-sans text-sm font-semibold text-gold-strong tabular-nums"
              >
                {String(i + 1).padStart(2, "0")}
              </span>
              <span className="min-w-0">
                <ClauseText text={section.title} />
              </span>
            </h2>
            <ReportButton
              compact
              className="-mt-1 -mr-2 shrink-0"
              where={`Key points: ${section.title}`}
              location={{ kind: "keyPoint", standard: slug, keyPoint: section.title }}
            />
            </div>
            <ul className="mt-4 space-y-3">
              {section.points.map((point) => (
                <li
                  key={point}
                  className="relative pl-5 text-base leading-relaxed md:text-[1.0625rem]"
                >
                  <span
                    aria-hidden
                    className="absolute top-[0.7em] left-0.5 size-1.5 rounded-full bg-primary/60"
                  />
                  <ClauseText text={point} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
