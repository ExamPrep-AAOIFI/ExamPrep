import type { Metadata } from "next";
import { Suspense } from "react";

import { AdminHeader, AdminNotice } from "@/components/admin/admin-ui";
import { ExamSettingsForm } from "@/components/admin/exam-settings-form";
import { PageSection, PageShell } from "@/components/ui/page";
import { requireAdmin } from "@/lib/admin/auth";
import { adminRoutes } from "@/lib/admin/routes";
import { mockCoverage } from "@/lib/exam/attempts";
import { readExamSettings } from "@/lib/exam/config";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

import { AdminLoading } from "../loading-text";

export const metadata: Metadata = { title: "Exam settings" };

export default function ExamSettingsPage() {
  return (
    <PageShell width="narrow">
      <Suspense fallback={<AdminLoading />}>
        <ExamSettings />
      </Suspense>
    </PageShell>
  );
}

async function ExamSettings() {
  await requireAdmin();
  const header = (
    <AdminHeader
      back={{ href: adminRoutes.home, label: "Admin" }}
      title="Exam settings"
      description="The mock exam in Practice. Changes apply to exams started afterwards and are logged."
    />
  );
  if (!getSupabaseEnv()) return <>{header}<div className="mt-6"><AdminNotice>Supabase is not set up.</AdminNotice></div></>;
  const { settings, ok } = await readExamSettings(await createClient());
  const coverage = mockCoverage();
  const available = coverage.reduce((a, s) => a + s.questions, 0);
  return (
    <>
      {header}
      {!ok ? (
        <div className="mt-6">
          <AdminNotice tone="error">
            The saved settings could not be read: run the migration 20261223000000_mock_exams.sql. The defaults are shown.
          </AdminNotice>
        </div>
      ) : null}
      <div className="mt-6">
        <ExamSettingsForm values={settings} />
      </div>
      <PageSection id="banks" title="Mock banks">
        <p className="px-1 text-[0.9375rem] text-muted-foreground">
          {available === 0
            ? "No standard has published mock questions yet."
            : `${available} question${available === 1 ? "" : "s"} across ${coverage.length} standard${coverage.length === 1 ? "" : "s"}${
                available < settings.questionCount ? `: students get a mini mock of ${available}.` : "."
              }`}
        </p>
      </PageSection>
    </>
  );
}
