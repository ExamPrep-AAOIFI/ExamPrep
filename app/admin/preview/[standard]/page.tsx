import { BookA, ListChecks } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AdminHeader } from "@/components/admin/admin-ui";
import { PreviewBanner } from "@/components/admin/preview-banner";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { PageSection, PageShell } from "@/components/ui/page";
import { requireStaff } from "@/lib/admin/auth";
import { publishGroups, STATUS_LABELS } from "@/lib/admin/publishing";
import { adminRoutes } from "@/lib/admin/routes";
import { getAnyStandard } from "@/lib/content/load";

import { AdminLoading } from "../../loading-text";

export const metadata: Metadata = { title: "Preview" };

type Props = PageProps<"/admin/preview/[standard]">;

export default function PreviewStandardPage({ params }: Props) {
  return (
    <PageShell>
      <Suspense fallback={<AdminLoading />}>
        <PreviewStandard params={params} />
      </Suspense>
    </PageShell>
  );
}

async function PreviewStandard({ params }: Pick<Props, "params">) {
  await requireStaff();
  const { standard: slug } = await params;
  const standard = getAnyStandard(slug);
  const group = publishGroups().find((g) => g.standard === slug);
  if (!standard || !group) notFound();
  const [own, ...parts] = group.items;
  return (
    <>
      <AdminHeader back={{ href: adminRoutes.publish, label: "Publishing" }} title={standard.label} description={standard.title} />
      <div className="mt-4">
        <PreviewBanner status={own.status} visible={own.visible} />
      </div>
      <PageSection id="parts" title="Open as students would see it">
        <ListGroup>
          {parts.map((item) => (
            <ListRow
              key={item.path}
              href={item.previewHref}
              icon={item.kind === "lesson" ? item.lesson : item.kind === "keyPoints" ? <ListChecks /> : <BookA />}
              tone={item.visible ? "valid" : "muted"}
              title={item.label}
              details={`${STATUS_LABELS[item.status]} · ${item.visible ? "Students see it" : "Hidden from students"}`}
            />
          ))}
        </ListGroup>
      </PageSection>
    </>
  );
}
