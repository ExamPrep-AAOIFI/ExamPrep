import type { Metadata } from "next";
import { Suspense } from "react";

import { PageShell } from "@/components/ui/page";
import { requireStaff } from "@/lib/admin/auth";

import { AdminLoading } from "../../../../../loading-text";
import { EditorPage } from "../../../../editor-page";

export const metadata: Metadata = { title: "Edit lesson details" };

type Props = PageProps<"/admin/content/[standard]/lessons/[lesson]/details">;

export default function EditDetailsPage({ params, searchParams }: Props) {
  return (
    <PageShell width="wide">
      <Suspense fallback={<AdminLoading />}>
        <Editor params={params} searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}

async function Editor({ params, searchParams }: Props) {
  await requireStaff();
  const { standard, lesson } = await params;
  const { report } = await searchParams;
  return <EditorPage target={{ kind: "details", standard, lesson: Number(lesson) }} report={report} />;
}
