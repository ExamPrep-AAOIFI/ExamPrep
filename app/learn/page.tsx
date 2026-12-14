import type { Metadata } from "next";
import { Suspense } from "react";

import { CatalogueBrowser, type CatalogueItem } from "@/components/learn/catalogue-browser";
import { PageHeader } from "@/components/study/page-header";
import { PageShell } from "@/components/ui/page";
import { getCurrentUser } from "@/lib/auth/profile";
import { getCatalogue } from "@/lib/content/catalogue";
import { getPathway, pathwayRank } from "@/lib/content/pathway";
import { routes } from "@/lib/content/routes";
import { getLearningOverview } from "@/lib/learning/overview";
import type { StandardStatus } from "@/lib/learning/types";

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
      <PageHeader
        title="Learn"
        meta={`All ${items.length} AAOIFI Shari'ah Standards · ${available} available now`}
      />
      <div className="mt-8">
        {/* Each standard's status is per student, so it streams in. */}
        <Suspense fallback={<CatalogueBrowser items={items} statuses={null} signedIn={null} />}>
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
  const statuses: Record<number, StandardStatus> | null = overview
    ? Object.fromEntries(overview.map((o) => [numbers.get(o.slug) ?? 0, o.status]))
    : user
      ? null
      : {};
  return <CatalogueBrowser items={items} statuses={statuses} signedIn={Boolean(user)} />;
}
