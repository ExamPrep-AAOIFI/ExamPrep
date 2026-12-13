import type { Metadata } from "next";
import { Suspense } from "react";

import { PageShell } from "@/components/ui/page";
import { requireStaff } from "@/lib/admin/auth";

import { AdminLoading } from "../../../../../../loading-text";
import { EditorPage } from "../../../../../editor-page";

export const metadata: Metadata = { title: "Edit question" };

type Props = PageProps<"/admin/content/[standard]/lessons/[lesson]/questions/[id]">;

export default function EditQuestionPage({ params, searchParams }: Props) {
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
  const { standard, lesson, id } = await params;
  const { report } = await searchParams;
  return (
    <EditorPage
      target={{ kind: "question", standard, lesson: Number(lesson), id: decodeURIComponent(id) }}
      report={report}
    />
  );
}
