import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AdminHeader } from "@/components/admin/admin-ui";
import { PreviewBanner } from "@/components/admin/preview-banner";
import { TermPreviewList } from "@/components/admin/term-preview-list";
import { PageShell } from "@/components/ui/page";
import { requireStaff } from "@/lib/admin/auth";
import { findPublishItem } from "@/lib/admin/publishing";
import { adminRoutes } from "@/lib/admin/routes";
import { getAllTerms, getAnyStandard, getTermsStatus } from "@/lib/content/load";

import { AdminLoading } from "../../../loading-text";

export const metadata: Metadata = { title: "Terms preview" };

type Props = PageProps<"/admin/preview/[standard]/terms">;

export default function PreviewTermsPage({ params }: Props) {
  return (
    <PageShell>
      <Suspense fallback={<AdminLoading />}>
        <PreviewTerms params={params} />
      </Suspense>
    </PageShell>
  );
}

async function PreviewTerms({ params }: Pick<Props, "params">) {
  await requireStaff();
  const { standard: slug } = await params;
  const standard = getAnyStandard(slug);
  if (!standard?.termsFile) notFound();
  const terms = [...getAllTerms(slug)].sort((a, b) => a.term.localeCompare(b.term));
  const item = findPublishItem(`content/${standard.folder}/${standard.termsFile}`);
  return (
    <>
      <AdminHeader
        back={{ href: adminRoutes.preview(slug), label: standard.label }}
        title="Terms"
        description={`${standard.label} · ${terms.length} terms`}
      />
      <div className="mt-4">
        <PreviewBanner status={getTermsStatus(slug)} visible={item?.visible ?? false} />
      </div>
      <div className="mt-6">
        <TermPreviewList terms={terms} standard={slug} standardLabel={standard.label} />
      </div>
    </>
  );
}
