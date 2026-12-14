import { Languages, ListChecks } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import {
  ContentsView,
  ContentsWithProgress,
} from "@/components/learn/standard-contents";
import {
  StandardPath,
  StandardPathView,
} from "@/components/learning/standard-path";
import {
  StandardTestSection,
  StandardTestView,
} from "@/components/learning/standard-test-section";
import { Arabic } from "@/components/study/arabic";
import { BackLink } from "@/components/study/back-link";
import { standardDetails } from "@/components/study/standard-card";
import { IconTile, ListGroup, ListRow } from "@/components/ui/list-row";
import { PageSection, PageShell } from "@/components/ui/page";
import {
  getKeyPoints,
  getLessonMetas,
  getStandard,
  getStandards,
  getTerms,
} from "@/lib/content/load";
import { getContents } from "@/lib/content/contents";
import { atLeastOne } from "@/lib/content/lesson-page";
import { routes } from "@/lib/content/routes";
import { checkQuestionBanks } from "@/lib/learning/questions";
import { OfflineDownload } from "@/components/offline/offline-download";
import { StandardTabs } from "@/components/learn/standard-tabs";

export function generateStaticParams() {
  return atLeastOne(
    getStandards().map((s) => ({ standard: s.slug })),
    { standard: "none" },
  );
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
  // Also the build-time coverage check: throws if an entry points nowhere.
  const contents = getContents(slug);
  // Build-time check of the question files (fixed option orders, mock lessons).
  checkQuestionBanks();

  const header = (
    <div className="flex items-start gap-4">
      <IconTile tone="primary" size="lg">
        {standard.label.replace(/\s+/g, "\u00a0")}
      </IconTile>
      <div className="min-w-0 flex-1">
        <h1 className="text-[1.625rem] leading-tight font-semibold tracking-tight md:text-[2rem]">
          {standard.title}
        </h1>
        {standard.arabicTitle ? (
          <Arabic className="mt-1 block text-left text-lg text-muted-foreground">
            {standard.arabicTitle}
          </Arabic>
        ) : null}
        <p className="mt-1.5 text-sm text-muted-foreground">
          {standardDetails(slug, true)}
        </p>
      </div>
    </div>
  );

  return (
    <PageShell>
      <BackLink href="/learn">Learn</BackLink>
      {/* The standard's title first, then its tabs. */}
      <div className="mt-3">{header}</div>
      <StandardTabs
        tabs={[
          {
            id: "lessons",
            label: "Lessons",
            panel: (
              <>
                <div className="mt-3">
                  {/* Progress and statuses are per student, so they stream in. */}
                  <Suspense
                    fallback={
                      <StandardPathView
                        slug={slug}
                        lessons={lessons}
                        header={null}
                        loading
                      />
                    }
                  >
                    <StandardPath
                      slug={slug}
                      lessons={lessons}
                      header={null}
                    />
                  </Suspense>
                </div>

                <Suspense
                  fallback={
                    <StandardTestView slug={slug} total={lessons.length} />
                  }
                >
                  <StandardTestSection slug={slug} total={lessons.length} />
                </Suspense>

                <PageSection id="offline" title="Offline">
                  <OfflineDownload
                    paths={[
                      routes.standard(slug),
                      ...lessons.flatMap((_, i) => [
                        routes.lesson(slug, i + 1),
                        routes.lessonKeyPoints(slug, i + 1),
                        routes.lessonTerms(slug, i + 1),
                      ]),
                      ...(keyPoints ? [routes.keyPoints(slug)] : []),
                      ...(terms.length > 0 ? [routes.terms(slug)] : []),
                    ]}
                  />
                </PageSection>
              </>
            ),
          },
          {
            id: "contents",
            label: "Contents",
            panel: (
              <>
                <Suspense
                  fallback={<ContentsView slug={slug} contents={contents} />}
                >
                  <ContentsWithProgress slug={slug} contents={contents} />
                </Suspense>
              </>
            ),
          },
          ...(keyPoints || terms.length > 0
            ? [
                {
                  id: "revise",
                  label: "Revise",
                  panel: (
                    <>
                      {keyPoints || terms.length > 0 ? (
                        <PageSection id="revise" title="Revise">
                          <ListGroup>
                            {keyPoints ? (
                              <ListRow
                                href={routes.keyPoints(slug)}
                                icon={<ListChecks />}
                                tone="gold"
                                title="Key points"
                                details={`The whole standard on one page · ${keyPoints.sections.length} sections`}
                              />
                            ) : null}
                            {terms.length > 0 ? (
                              <ListRow
                                href={routes.terms(slug)}
                                icon={<Languages />}
                                tone="gold"
                                title="Terms"
                                details={`${terms.length} Arabic and finance terms`}
                              />
                            ) : null}
                          </ListGroup>
                        </PageSection>
                      ) : null}
                    </>
                  ),
                },
              ]
            : []),
        ]}
      />
    </PageShell>
  );
}
