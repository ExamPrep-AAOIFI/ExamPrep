import { Download } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";

import { AdminHeader } from "@/components/admin/admin-ui";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { PageSection, PageShell } from "@/components/ui/page";
import { requireAdmin } from "@/lib/admin/auth";
import { adminRoutes } from "@/lib/admin/routes";

import { AdminLoading } from "../loading-text";

export const metadata: Metadata = { title: "Exports" };

export default function ExportsPage() {
  return (
    <PageShell>
      <Suspense fallback={<AdminLoading />}>
        <Exports />
      </Suspense>
    </PageShell>
  );
}

async function Exports() {
  await requireAdmin();
  return (
    <>
      <AdminHeader
        back={{ href: adminRoutes.home, label: "Admin" }}
        title="Exports"
        description="CSV files for spreadsheets. Each download is recorded in the activity log. They contain personal data: keep them safe and delete them when done."
      />
      <PageSection id="files" title="Download">
        <ListGroup>
          <ListRow
            href={adminRoutes.exportFile("users")}
            external
            icon={<Download />}
            tone="primary"
            title="Users"
            details="Email, username, role, status, sign-up, last active, lessons passed"
          />
          <ListRow
            href={adminRoutes.exportFile("reports")}
            external
            icon={<Download />}
            tone="soft"
            title="Reports"
            details="Location, type, message, reporter, status, note, dates"
          />
          <ListRow
            href={adminRoutes.exportFile("quiz-results")}
            external
            icon={<Download />}
            tone="soft"
            title="Quiz results"
            details="One row per quiz: user, lesson, score, passed, date"
          />
        </ListGroup>
      </PageSection>
    </>
  );
}
