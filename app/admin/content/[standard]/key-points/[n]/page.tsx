import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { PageShell } from "@/components/ui/page";
import { requireStaff } from "@/lib/admin/auth";

import { AdminLoading } from "../../../../loading-text";
import { EditorPage } from "../../../editor-page";

export const metadata: Metadata = { title: "Edit key points" };

type Props = PageProps<"/admin/content/[standard]/key-points/[n]">;

export default function EditKeyPointPage({ params, searchParams }: Props) {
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
  const { standard, n } = await params;
  const { report } = await searchParams;
  const number = Number(n);
  if (!Number.isInteger(number) || number < 1) notFound();
  return <EditorPage target={{ kind: "keyPoint", standard, index: number - 1 }} report={report} />;
}
