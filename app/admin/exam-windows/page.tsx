import type { Metadata } from "next";
import { Suspense } from "react";

import { AdminHeader, AdminNotice } from "@/components/admin/admin-ui";
import { ExamWindowForm } from "@/components/admin/exam-window-form";
import { PageSection, PageShell } from "@/components/ui/page";
import { requireAdmin } from "@/lib/admin/auth";
import { adminRoutes } from "@/lib/admin/routes";
import { getExamWindows } from "@/lib/exam/windows";
import { todayIn } from "@/lib/profile/dates";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

import { AdminLoading } from "../loading-text";

export const metadata: Metadata = { title: "Exam windows" };

export default function ExamWindowsPage() {
  return (
    <PageShell width="narrow">
      <Suspense fallback={<AdminLoading />}>
        <ExamWindows />
      </Suspense>
    </PageShell>
  );
}

async function ExamWindows() {
  const admin = await requireAdmin();
  const header = (
    <AdminHeader
      back={{ href: adminRoutes.home, label: "Admin" }}
      title="Exam windows"
      description="The CPSS sittings students choose from, and the registration deadlines for reminders. Check each date against AAOIFI's website. Changes are logged."
    />
  );
  if (!getSupabaseEnv()) return <>{header}<div className="mt-6"><AdminNotice>Supabase is not set up.</AdminNotice></div></>;
  const windows = await getExamWindows(await createClient(), todayIn(admin.timeZone), true);
  return (
    <>
      {header}
      <PageSection id="add" title="Add a window">
        <div className="surface p-4 md:p-5">
          <ExamWindowForm />
        </div>
      </PageSection>
      <PageSection id="windows" title="Windows">
        {windows.length === 0 ? (
          <p className="px-1 text-[0.9375rem] text-muted-foreground">No windows yet. Students see “Not sure yet” only.</p>
        ) : (
          <div className="grid gap-4">
            {windows.map((w) => (
              <div key={w.id} className="surface p-4 md:p-5">
                <ExamWindowForm values={w} />
              </div>
            ))}
          </div>
        )}
      </PageSection>
    </>
  );
}
