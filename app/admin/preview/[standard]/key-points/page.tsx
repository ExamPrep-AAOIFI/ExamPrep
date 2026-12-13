import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AdminHeader } from "@/components/admin/admin-ui";
import { PreviewBanner } from "@/components/admin/preview-banner";
import { KeyPointSectionCard } from "@/components/study/key-point-section";
import { PageShell } from "@/components/ui/page";
import { requireStaff } from "@/lib/admin/auth";
import { findPublishItem } from "@/lib/admin/publishing";
import { adminRoutes } from "@/lib/admin/routes";
import { getAnyKeyPoints, getAnyStandard } from "@/lib/content/load";

import { AdminLoading } from "../../../loading-text";

export const metadata: Metadata = { title: "Key points preview" };

type Props = PageProps<"/admin/preview/[standard]/key-points">;

export default function PreviewKeyPointsPage({ params }: Props) {
  return (
    <PageShell>
      <Suspense fallback={<AdminLoading />}>
        <PreviewKeyPoints params={params} />
      </Suspense>
    </PageShell>
  );
}

async function PreviewKeyPoints({ params }: Pick<Props, "params">) {
  await requireStaff();
  const { standard: slug } = await params;
  const standard = getAnyStandard(slug);
  const keyPoints = getAnyKeyPoints(slug);
  if (!standard?.keyPointsFile || !keyPoints) notFound();
  const item = findPublishItem(`content/${standard.folder}/${standard.keyPointsFile}`);
  return (
    <>
      <AdminHeader back={{ href: adminRoutes.preview(slug), label: standard.label }} title={keyPoints.title || "Key points"} />
      <div className="mt-4">
        <PreviewBanner status={keyPoints.status} visible={item?.visible ?? false} />
      </div>
      <div className="mt-6 grid gap-4">
        {keyPoints.sections.map((s, i) => (
          <KeyPointSectionCard key={s.title} slug={slug} number={i + 1} title={s.title} points={s.points} preview />
        ))}
      </div>
    </>
  );
}
