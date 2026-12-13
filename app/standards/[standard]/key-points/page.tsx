import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { BackLink } from "@/components/study/back-link";
import { KeyPointSectionCard } from "@/components/study/key-point-section";
import { PageHeader } from "@/components/study/page-header";
import { StatusBadge } from "@/components/study/status-badge";
import { getKeyPoints, getStandard, getStandards } from "@/lib/content/load";
import { atLeastOne } from "@/lib/content/lesson-page";
import { routes } from "@/lib/content/routes";

export function generateStaticParams() {
  return atLeastOne(
    getStandards()
      .filter((s) => getKeyPoints(s.slug))
      .map((s) => ({ standard: s.slug })),
    { standard: "none" },
  );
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

      <div className="mt-8 gap-4 lg:columns-2">
        {keyPoints.sections.map((section, i) => (
          <KeyPointSectionCard
            key={section.title}
            slug={slug}
            number={i + 1}
            title={section.title}
            points={section.points}
          />
        ))}
      </div>
    </main>
  );
}
