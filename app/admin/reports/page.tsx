import { Flag, UserCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AdminHeader, AdminNotice, EmptyState, Field, selectClass } from "@/components/admin/admin-ui";
import { FilterForm } from "@/components/admin/filter-form";
import { AdminReportStatus, REPORT_STATUS_LABELS } from "@/components/admin/report-status";
import { Button } from "@/components/ui/button";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { PageShell } from "@/components/ui/page";
import { requireStaff } from "@/lib/admin/auth";
import {
  getPeople,
  listReports,
  parseReportFilters,
  personName,
  REPORTS_PAGE_SIZE,
  type ReportFilters,
} from "@/lib/admin/data";
import { formatDate } from "@/lib/admin/format";
import { reportStandardLabel, reportTarget } from "@/lib/admin/reports";
import { adminRoutes } from "@/lib/admin/routes";
import { getAllStandards } from "@/lib/content/load";
import { REPORT_STATUSES, REPORT_TYPES, reportTypeLabel } from "@/lib/reports";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

import { AdminLoading } from "../loading-text";

export const metadata: Metadata = { title: "Reports" };

export default function ReportsInboxPage({ searchParams }: PageProps<"/admin/reports">) {
  return (
    <PageShell>
      <Suspense fallback={<AdminLoading />}>
        <ReportsInbox searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}

function query(filters: ReportFilters, change: Partial<Record<keyof ReportFilters, string | undefined>>) {
  const base: Record<string, string | undefined> = {
    status: filters.status,
    standard: filters.standard,
    type: filters.type,
    mine: filters.mine ? "1" : undefined,
  };
  return { ...base, ...change };
}

async function ReportsInbox({ searchParams }: Pick<PageProps<"/admin/reports">, "searchParams">) {
  const user = await requireStaff();
  const filters = parseReportFilters(await searchParams);

  if (!getSupabaseEnv()) {
    return <AdminNotice>Reports aren&apos;t available: Supabase is not set up.</AdminNotice>;
  }
  const db = await createClient();
  const { reports, error } = await listReports(db, user.id, filters);
  const people = await getPeople(
    db,
    reports.flatMap((r) => [r.userId, r.assignedTo ?? ""]),
  );

  const tabs = [{ value: undefined, label: "All" }, ...REPORT_STATUSES.map((s) => ({ value: s, label: REPORT_STATUS_LABELS[s] }))];

  return (
    <>
      <AdminHeader
        back={{ href: adminRoutes.home, label: "Admin" }}
        title="Reports"
        description="Problems students reported. Newest first."
      />

      <nav aria-label="Status" className="-mx-4 mt-6 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <ul className="flex gap-2">
          {tabs.map((tab) => {
            const active = filters.status === tab.value;
            return (
              <li key={tab.label}>
                <Link
                  href={adminRoutes.reports(query(filters, { status: tab.value }))}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors",
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-foreground hover:border-primary/40",
                  )}
                >
                  {tab.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="mt-4">
        <FilterForm action={adminRoutes.reports()} label="Filter reports">
          {filters.status ? <input type="hidden" name="status" value={filters.status} /> : null}
          <Field id="filter-standard" label="Standard">
            <select id="filter-standard" name="standard" defaultValue={filters.standard ?? ""} className={selectClass}>
              <option value="">All standards</option>
              {getAllStandards().map((s) => (
                <option key={s.slug} value={s.slug}>
                  {s.label}: {s.title}
                </option>
              ))}
            </select>
          </Field>
          <Field id="filter-type" label="Type">
            <select id="filter-type" name="type" defaultValue={filters.type ?? ""} className={selectClass}>
              <option value="">All types</option>
              {REPORT_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </Field>
          <label className="flex min-h-11 items-center gap-3 text-[0.9375rem] font-medium text-heading">
            <input
              type="checkbox"
              name="mine"
              value="1"
              defaultChecked={filters.mine}
              className="size-5 accent-[var(--primary)]"
            />
            Assigned to me
          </label>
          <Button type="submit" variant="outline">
            Apply
          </Button>
        </FilterForm>
      </div>

      <div className="mt-6">
        {error ? (
          <AdminNotice>Reports could not be loaded. Has the admin migration been run?</AdminNotice>
        ) : reports.length === 0 ? (
          <EmptyState icon={<Flag />}>No reports match these filters.</EmptyState>
        ) : (
          <>
            <ListGroup label="Reports">
              {reports.map((r) => {
                const target = reportTarget(r);
                const assignee = r.assignedTo ? people.get(r.assignedTo) : null;
                return (
                  <ListRow
                    key={r.id}
                    href={adminRoutes.report(r.id)}
                    icon={<Flag />}
                    tone={r.status === "new" ? "primary" : "soft"}
                    title={r.locationLabel}
                    details={[
                      target.what,
                      reportTypeLabel(r.type),
                      personName(people.get(r.userId)),
                      formatDate(r.createdAt, user.timeZone),
                    ].join(" · ")}
                    trailing={<AdminReportStatus status={r.status} />}
                    body={
                      <>
                        <span className="line-clamp-3 whitespace-pre-line">{r.message}</span>
                        {r.assignedTo ? (
                          <span className="mt-1.5 flex items-center gap-1.5 text-sm text-muted-foreground">
                            <UserCheck aria-hidden className="size-4" />
                            {r.assignedTo === user.id ? "Assigned to you" : `Assigned to ${personName(assignee)}`}
                          </span>
                        ) : null}
                      </>
                    }
                  />
                );
              })}
            </ListGroup>
            <p className="mt-3 px-1 text-sm text-muted-foreground">
              {reports.length === REPORTS_PAGE_SIZE
                ? `Showing the newest ${REPORTS_PAGE_SIZE}. Use the filters to narrow the list.`
                : `${reports.length} ${reports.length === 1 ? "report" : "reports"}`}
              {filters.standard ? ` in ${reportStandardLabel(filters.standard)}` : ""}.
            </p>
          </>
        )}
      </div>
    </>
  );
}
