import { CircleHelp, FileText } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { parse as parseYaml } from "yaml";

import { AdminHeader, EmptyState } from "@/components/admin/admin-ui";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { PageSection, PageShell } from "@/components/ui/page";
import { requireStaff } from "@/lib/admin/auth";
import { loadSource, targetPath } from "@/lib/admin/content-source";
import { adminRoutes } from "@/lib/admin/routes";
import { getAnyStandard } from "@/lib/content/load";

import { AdminLoading } from "../../../loading-text";

export const metadata: Metadata = { title: "Mock exam questions" };

type Props = PageProps<"/admin/content/[standard]/mock">;

export default function ContentMockPage({ params }: Props) {
  return (
    <PageShell>
      <Suspense fallback={<AdminLoading />}>
        <MockContent params={params} />
      </Suspense>
    </PageShell>
  );
}

type Row = { id: string; type: string; prompt: string; lesson?: number };

/** A standard's mock exam bank (questions/mock.yaml), for staff only. */
async function MockContent({ params }: Pick<Props, "params">) {
  await requireStaff();
  const { standard: slug } = await params;
  const standard = getAnyStandard(slug);
  const path = standard ? targetPath({ kind: "question", standard: slug, lesson: 0, id: "x" }) : null;
  if (!standard || !path) notFound();
  const file = await loadSource(path);
  let questions: Row[] = [];
  try {
    const data = file ? (parseYaml(file.text) as { questions?: Row[] }) : null;
    questions = (data?.questions ?? []).filter((q) => q && typeof q.id === "string");
  } catch {
    questions = [];
  }

  return (
    <>
      <AdminHeader
        back={{ href: adminRoutes.contentStandard(slug), label: standard.label }}
        title="Mock exam questions"
        description={`${standard.label} · questions/mock.yaml · ${questions.length} questions`}
      />
      <PageSection id="questions" title="Questions">
        {questions.length ? (
          <ListGroup>
            {questions.map((q) => (
              <ListRow
                key={q.id}
                href={adminRoutes.editQuestion(slug, 0, q.id)}
                icon={q.type === "true_false" ? <CircleHelp /> : <FileText />}
                tone="muted"
                title={<span className="line-clamp-2">{String(q.prompt ?? "")}</span>}
                details={`${q.id} · ${String(q.type).replace("_", " ")}${q.lesson ? ` · Lesson ${q.lesson}` : ""}`}
              />
            ))}
          </ListGroup>
        ) : (
          <EmptyState>
            No mock questions yet. Add content/{standard.folder}/questions/mock.yaml (see content/README.md).
          </EmptyState>
        )}
      </PageSection>
    </>
  );
}
