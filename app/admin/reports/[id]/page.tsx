import { ExternalLink, MapPin, PencilLine } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AdminHeader, AdminNotice } from "@/components/admin/admin-ui";
import { AdminReportStatus } from "@/components/admin/report-status";
import { AssignForm, ReportStatusForm } from "@/components/admin/report-forms";
import { PageSection, PageShell } from "@/components/ui/page";
import { requireStaff } from "@/lib/admin/auth";
import { getPeople, getReport, getStaffMembers, personName } from "@/lib/admin/data";
import { formatDateTime } from "@/lib/admin/format";
import { reportEditHref, reportTarget } from "@/lib/admin/reports";
import { isAdminRole } from "@/lib/admin/roles";
import { adminRoutes } from "@/lib/admin/routes";
import { ROLE_LABELS } from "@/lib/admin/roles";
import { reportTypeLabel } from "@/lib/reports";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

import { AdminLoading } from "../../loading-text";

export const metadata: Metadata = { title: "Report" };

export default function ReportPage({ params }: PageProps<"/admin/reports/[id]">) {
  return (
    <PageShell width="narrow">
      <Suspense fallback={<AdminLoading />}>
        <ReportDetail params={params} />
      </Suspense>
    </PageShell>
  );
}

async function ReportDetail({ params }: Pick<PageProps<"/admin/reports/[id]">, "params">) {
  const user = await requireStaff();
  const { id } = await params;
  if (!getSupabaseEnv()) {
    return <AdminNotice>Reports aren&apos;t available: Supabase is not set up.</AdminNotice>;
  }
  const db = await createClient();
  const report = await getReport(db, id);
  if (!report) notFound();
  const admin = isAdminRole(user.role);
  const [people, staff] = await Promise.all([
    getPeople(db, [report.userId, report.assignedTo ?? ""]),
    admin ? getStaffMembers(db) : Promise.resolve([]),
  ]);
  const target = reportTarget(report);
  const editHref = reportEditHref(report);

  const facts: [string, React.ReactNode][] = [
    ["Type", reportTypeLabel(report.type)],
    ["Sent by", personName(people.get(report.userId))],
    ["Sent", formatDateTime(report.createdAt, user.timeZone)],
    ["Last change", formatDateTime(report.updatedAt, user.timeZone)],
    [
      "Build",
      <code key="b" className="text-sm break-all">
        {report.buildId ?? "—"}
      </code>,
    ],
    [
      "Assigned to",
      report.assignedTo
        ? report.assignedTo === user.id
          ? "You"
          : personName(people.get(report.assignedTo))
        : "Nobody",
    ],
  ];

  return (
    <>
      <AdminHeader
        back={{ href: adminRoutes.reports(), label: "Reports" }}
        title={report.locationLabel}
        description={target.what}
        action={<AdminReportStatus status={report.status} />}
      />

      <section aria-label="Report" className="surface mt-6 p-4 md:p-5">
        <p className="text-[1.0625rem] leading-relaxed whitespace-pre-line [overflow-wrap:anywhere]">
          {report.message}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href={target.href}
            target="_blank"
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-3.5 text-sm font-medium text-primary transition-colors hover:border-primary/40 hover:bg-secondary/40"
          >
            <MapPin aria-hidden className="size-4" />
            Open the exact place
            <ExternalLink aria-hidden className="size-3.5" />
          </Link>
          {editHref ? (
            <Link
              href={editHref}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-3.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
            >
              <PencilLine aria-hidden className="size-4" />
              Fix this
            </Link>
          ) : null}
        </div>
        <dl className="mt-5 grid gap-x-6 gap-y-3 border-t border-border/70 pt-4 text-[0.9375rem] sm:grid-cols-2">
          {facts.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
              <dd className="mt-0.5 text-heading [overflow-wrap:anywhere]">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <PageSection id="resolve" title="Status and note">
        <div className="surface p-4 md:p-5">
          <ReportStatusForm id={report.id} status={report.status} note={report.adminNote} />
        </div>
      </PageSection>

      {admin ? (
        <PageSection id="assign" title="Assign">
          <div className="surface p-4 md:p-5">
            <AssignForm
              id={report.id}
              assignedTo={report.assignedTo}
              staff={staff.map((p) => ({
                id: p.id,
                name: personName(p),
                role: ROLE_LABELS[p.role],
              }))}
            />
          </div>
        </PageSection>
      ) : null}
    </>
  );
}
