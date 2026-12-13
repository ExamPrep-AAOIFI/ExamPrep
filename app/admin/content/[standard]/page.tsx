import { BookA, ClipboardList, ListChecks } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AdminHeader } from "@/components/admin/admin-ui";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { PageSection, PageShell } from "@/components/ui/page";
import { requireStaff } from "@/lib/admin/auth";
import { splitKeyPoints } from "@/lib/admin/content-files";
import { loadSource } from "@/lib/admin/content-source";
import { adminRoutes } from "@/lib/admin/routes";
import { getAllLessons, getAllTerms, getAnyStandard } from "@/lib/content/load";

import { AdminLoading } from "../../loading-text";

export const metadata: Metadata = { title: "Edit content" };

export default function ContentStandardPage({ params }: PageProps<"/admin/content/[standard]">) {
  return (
    <PageShell>
      <Suspense fallback={<AdminLoading />}>
        <StandardContent params={params} />
      </Suspense>
    </PageShell>
  );
}

async function StandardContent({ params }: Pick<PageProps<"/admin/content/[standard]">, "params">) {
  await requireStaff();
  const { standard: slug } = await params;
  const standard = getAnyStandard(slug);
  if (!standard) notFound();
  const lessons = getAllLessons(slug);
  const keyPoints = standard.keyPointsFile
    ? await loadSource(`content/${standard.folder}/${standard.keyPointsFile}`)
    : null;
  const sections = keyPoints ? splitKeyPoints(keyPoints.text).sections : [];

  return (
    <>
      <AdminHeader back={{ href: adminRoutes.content, label: "Edit content" }} title={standard.label} description={standard.title} />
      <PageSection id="lessons" title="Lessons">
        <ListGroup>
          {lessons.map((l, i) => (
            <ListRow
              key={l.id}
              href={adminRoutes.contentLesson(slug, i + 1)}
              icon={i + 1}
              title={l.title}
              details={`Lesson ${i + 1} · ${l.status.replace("_", " ")}`}
            />
          ))}
        </ListGroup>
      </PageSection>
      <PageSection id="mock" title="Mock exam">
        <ListGroup>
          <ListRow
            href={adminRoutes.contentMock(slug)}
            icon={<ClipboardList />}
            title="Mock exam questions"
            details="questions/mock.yaml"
          />
        </ListGroup>
      </PageSection>
      {sections.length ? (
        <PageSection id="key-points" title="Key points">
          <ListGroup>
            {sections.map((s) => (
              <ListRow
                key={s.index}
                href={adminRoutes.editKeyPoint(slug, s.index)}
                icon={<ListChecks />}
                tone="gold"
                title={s.title || `Section ${s.index + 1}`}
                details={`Section ${s.index + 1}`}
              />
            ))}
          </ListGroup>
        </PageSection>
      ) : null}
      {standard.termsFile ? (
        <PageSection id="terms" title="Terms">
          <ListGroup>
            <ListRow
              href={adminRoutes.contentTerms(slug)}
              icon={<BookA />}
              title="Terms"
              details={`${getAllTerms(slug).length} terms`}
            />
          </ListGroup>
        </PageSection>
      ) : null}
    </>
  );
}
