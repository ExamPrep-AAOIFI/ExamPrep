import type { Metadata } from "next";
import { Suspense } from "react";

import {
  CatalogueBrowser,
  type CatalogueItem,
  type StandardProgress,
} from "@/components/learn/catalogue-browser";
import { LearnTitle } from "@/components/learn/learn-title";
import { PageShell, PageTitle } from "@/components/ui/page";
import { getCurrentUser } from "@/lib/auth/profile";
import { getCatalogue } from "@/lib/content/catalogue";
import { getPathway, pathwayRank } from "@/lib/content/pathway";
import { routes } from "@/lib/content/routes";
import { getLearningOverview } from "@/lib/learning/overview";

export const metadata: Metadata = {
  title: "Learn",
};

function catalogueItems(): CatalogueItem[] {
  const modules = getPathway();
  const items = getCatalogue().map((e) => ({
    number: e.number,
    label: e.label,
    title: e.title,
    arabicTitle: e.arabicTitle,
    note: e.note,
    href: e.slug ? routes.standard(e.slug) : null,
    lessonCount: e.lessonCount,
    module: (() => {
      const index = modules.findIndex((m) => m.standards.includes(e.number));
      return index >= 0 ? { index: index + 1, title: modules[index].title } : null;
    })(),
  }));
  // Pathway order: modules first to last, standards in their module's order.
  return items.sort((a, b) => pathwayRank(a.number) - pathwayRank(b.number));
}

export default function LearnPage() {
  const items = catalogueItems();
  const available = items.filter((i) => i.href).length;
  return (
    <PageShell>
      <PageTitle
        eyebrow={<LearnTitle cpss="Your CPSS route" normal="The standards" />}
        title={<LearnTitle cpss="Pathway" normal="Learn" />}
        description={`All ${items.length} AAOIFI Shari'ah Standards · ${available} available now`}
      />
      <div className="mt-8">
        {/* Each standard's status is per student, so it streams in. */}
        <Suspense fallback={<CatalogueBrowser items={items} progress={null} signedIn={null} />}>
          <CatalogueWithProgress items={items} />
        </Suspense>
      </div>
    </PageShell>
  );
}

async function CatalogueWithProgress({ items }: { items: CatalogueItem[] }) {
  const user = await getCurrentUser();
  const overview = await getLearningOverview(user);
  const numbers = new Map(getCatalogue().map((e) => [e.slug, e.number]));
  const progress: Record<number, StandardProgress> | null = overview
    ? Object.fromEntries(
        overview.map((o) => [
          numbers.get(o.slug) ?? 0,
          {
            status: o.status,
            passed: o.passed,
            total: o.total,
            nextHref: o.next ? routes.lesson(o.slug, o.next.position) : null,
            nextPosition: o.next?.position ?? null,
            open: o.open,
          },
        ]),
      )
    : null;
  return <CatalogueBrowser items={items} progress={progress} signedIn={Boolean(user)} />;
}
