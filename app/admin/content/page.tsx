import { BookOpen } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";

import { AdminHeader, AdminNotice } from "@/components/admin/admin-ui";
import { CopyrightReminder } from "@/components/admin/editor/editor-frame";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { PageSection, PageShell } from "@/components/ui/page";
import { requireStaff } from "@/lib/admin/auth";
import { hasGithubToken, MISSING_TOKEN_MESSAGE } from "@/lib/admin/github";
import { adminRoutes } from "@/lib/admin/routes";
import { getAllStandards } from "@/lib/content/load";

import { AdminLoading } from "../loading-text";

export const metadata: Metadata = { title: "Edit content" };

export default function ContentPage() {
  return (
    <PageShell>
      <Suspense fallback={<AdminLoading />}>
        <Content />
      </Suspense>
    </PageShell>
  );
}

async function Content() {
  await requireStaff();
  const standards = getAllStandards();
  return (
    <>
      <AdminHeader
        back={{ href: adminRoutes.home, label: "Admin" }}
        title="Edit content"
        description="Each edit becomes a GitHub pull request that an admin approves."
      />
      <div className="mt-6 grid gap-3">
        <CopyrightReminder />
        {hasGithubToken() ? null : <AdminNotice>{MISSING_TOKEN_MESSAGE}</AdminNotice>}
      </div>
      <PageSection id="standards" title="Standards">
        <ListGroup>
          {standards.map((s) => (
            <ListRow
              key={s.slug}
              href={adminRoutes.contentStandard(s.slug)}
              icon={<BookOpen />}
              title={`${s.label}: ${s.title}`}
              details={`${s.lessonFiles.length} lessons${s.keyPointsFile ? " · key points" : ""}${s.termsFile ? " · terms" : ""}`}
            />
          ))}
        </ListGroup>
      </PageSection>
    </>
  );
}
