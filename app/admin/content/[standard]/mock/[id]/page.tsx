import type { Metadata } from "next";
import { Suspense } from "react";

import { PageShell } from "@/components/ui/page";
import { requireStaff } from "@/lib/admin/auth";

import { AdminLoading } from "../../../../loading-text";
import { EditorPage } from "../../../editor-page";

export const metadata: Metadata = { title: "Edit mock question" };

type Props = PageProps<"/admin/content/[standard]/mock/[id]">;

export default function EditMockQuestionPage({ params, searchParams }: Props) {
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
  const { standard, id } = await params;
  const { report } = await searchParams;
  // Lesson 0 is the mock exam bank.
  return <EditorPage target={{ kind: "question", standard, lesson: 0, id: decodeURIComponent(id) }} report={report} />;
}
