import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { BackLink } from "@/components/study/back-link";
import { PageHeader } from "@/components/study/page-header";
import { TermsBrowser } from "@/components/study/terms-browser";
import { getStandard, getStandards, getTerms } from "@/lib/content/load";
import { atLeastOne } from "@/lib/content/lesson-page";
import { routes } from "@/lib/content/routes";

export function generateStaticParams() {
  return atLeastOne(
    getStandards()
      .filter((s) => getTerms(s.slug).length > 0)
      .map((s) => ({ standard: s.slug })),
    { standard: "none" },
  );
}

export async function generateMetadata({
  params,
}: PageProps<"/standards/[standard]/terms">): Promise<Metadata> {
  const standard = getStandard((await params).standard);
  return standard ? { title: `Terms · ${standard.label}` } : {};
}

export default async function TermsPage({
  params,
}: PageProps<"/standards/[standard]/terms">) {
  const { standard: slug } = await params;
  const standard = getStandard(slug);
  const terms = getTerms(slug);
  if (!standard || terms.length === 0) notFound();

  return (
    <main className="mx-auto w-full max-w-3xl animate-fade-in px-4 pt-6 pb-20 sm:px-6 md:pt-10 lg:max-w-5xl">
      <BackLink href={routes.standard(slug)}>
        {standard.label}: {standard.title}
      </BackLink>
      <PageHeader
        className="mt-4"
        eyebrow={
          <Badge className="px-3 py-1 text-[0.8125rem] font-semibold tracking-wide">
            {standard.label}
          </Badge>
        }
        title="Terms"
        meta="Search by term, plain spelling or meaning. No accents needed."
      />
      <div className="mt-8">
        <TermsBrowser terms={terms} standard={standard.slug} standardLabel={standard.label} />
      </div>
    </main>
  );
}
