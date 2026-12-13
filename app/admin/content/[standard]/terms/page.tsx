import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AdminHeader } from "@/components/admin/admin-ui";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { PageShell } from "@/components/ui/page";
import { requireStaff } from "@/lib/admin/auth";
import { adminRoutes } from "@/lib/admin/routes";
import { getAllTerms, getAnyStandard } from "@/lib/content/load";

import { AdminLoading } from "../../../loading-text";

export const metadata: Metadata = { title: "Edit terms" };

export default function ContentTermsPage({ params }: PageProps<"/admin/content/[standard]/terms">) {
  return (
    <PageShell>
      <Suspense fallback={<AdminLoading />}>
        <Terms params={params} />
      </Suspense>
    </PageShell>
  );
}

async function Terms({ params }: Pick<PageProps<"/admin/content/[standard]/terms">, "params">) {
  await requireStaff();
  const { standard: slug } = await params;
  const standard = getAnyStandard(slug);
  if (!standard) notFound();
  const terms = [...getAllTerms(slug)].sort((a, b) => a.term.localeCompare(b.term));
  return (
    <>
      <AdminHeader
        back={{ href: adminRoutes.contentStandard(slug), label: standard.label }}
        title="Terms"
        description={`${standard.label} · ${terms.length} terms`}
      />
      <ListGroup className="mt-6">
        {terms.map((t) => (
          <ListRow
            key={t.id}
            href={adminRoutes.editTerm(slug, t.id)}
            icon={t.term.slice(0, 1).toUpperCase()}
            tone={t.category === "arabic" ? "gold" : "soft"}
            title={t.term}
            details={t.meaning}
          />
        ))}
      </ListGroup>
    </>
  );
}
