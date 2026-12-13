import { ExternalLink, Flag, GitPullRequest } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AdminHeader, AdminNotice, Pill } from "@/components/admin/admin-ui";
import { DiffView } from "@/components/admin/diff-view";
import { EditActions } from "@/components/admin/edit-actions";
import { EditStatusPill, SelfApprovedPill } from "@/components/admin/edit-status";
import { AdminReportStatus } from "@/components/admin/report-status";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { PageSection, PageShell } from "@/components/ui/page";
import { requireStaff } from "@/lib/admin/auth";
import { getPeople, personName, UUID } from "@/lib/admin/data";
import { getEdit, syncEdit } from "@/lib/admin/edits";
import { formatDateTime } from "@/lib/admin/format";
import { REPORT_COLUMNS, toAdminReport } from "@/lib/admin/reports";
import { isAdminRole } from "@/lib/admin/roles";
import { adminRoutes } from "@/lib/admin/routes";
import { ALLOW_ADMIN_SELF_APPROVAL } from "@/lib/admin/settings";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

import { AdminLoading } from "../../loading-text";

export const metadata: Metadata = { title: "Content edit" };

export default function EditPage({ params }: PageProps<"/admin/edits/[id]">) {
  return (
    <PageShell>
      <Suspense fallback={<AdminLoading />}>
        <EditDetail params={params} />
      </Suspense>
    </PageShell>
  );
}

const CHECKS = {
  pending: { tone: "info", label: "Checks running" },
  passed: { tone: "valid", label: "Checks passed" },
  failed: { tone: "invalid", label: "Checks failed" },
} as const;

async function EditDetail({ params }: Pick<PageProps<"/admin/edits/[id]">, "params">) {
  const user = await requireStaff();
  const { id } = await params;
  if (!UUID.test(id) || !getSupabaseEnv()) notFound();
  const db = await createClient();
  const found = await getEdit(db, id);
  if (!found) notFound();

  // Keep it in step with GitHub (checks, preview, conflicts, merge once approved).
  const { edit, message } = createAdminClient() ? await syncEdit(found) : { edit: found, message: undefined };

  const [people, reportRows] = await Promise.all([
    getPeople(db, [edit.authorId ?? "", edit.approvedBy ?? ""]),
    edit.reportIds.length
      ? db.from("reports").select(REPORT_COLUMNS).in("id", edit.reportIds)
      : Promise.resolve({ data: [] as unknown[] }),
  ]);
  const reports = ((reportRows.data ?? []) as Record<string, unknown>[]).map(toAdminReport);

  const admin = isAdminRole(user.role);
  const open = ["waiting", "approved", "conflict"].includes(edit.status);
  const own = edit.authorId === user.id;
  const decideBlocked =
    own && !ALLOW_ADMIN_SELF_APPROVAL ? "This is your own edit: another admin needs to approve it." : null;

  return (
    <>
      <AdminHeader
        back={{ href: adminRoutes.edits(open ? undefined : { view: "history" }), label: "Content edits" }}
        title={edit.title}
        description={`${edit.kind === "publish" ? "Publish change" : "Content edit"} by ${personName(people.get(edit.authorId ?? ""))} · ${formatDateTime(edit.createdAt, user.timeZone)}`}
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <EditStatusPill status={edit.status} />
        {edit.selfApproved ? <SelfApprovedPill /> : null}
        {open && edit.checks ? <Pill tone={CHECKS[edit.checks].tone}>{CHECKS[edit.checks].label}</Pill> : null}
      </div>

      {message ? (
        <div className="mt-4">
          <AdminNotice tone="info">{message}</AdminNotice>
        </div>
      ) : null}
      {edit.status === "conflict" ? (
        <div className="mt-4">
          <AdminNotice>
            This edit conflicts with a newer change to the same file. Open the pull request to resolve it, or reject it
            and edit again from the latest version.
          </AdminNotice>
        </div>
      ) : null}

      <PageSection id="details" title="Details">
        <ListGroup>
          {edit.prUrl ? (
            <ListRow
              href={edit.prUrl}
              external
              icon={<GitPullRequest />}
              title={`Pull request #${edit.prNumber}`}
              details={edit.branch}
              trailing={<ExternalLink aria-hidden className="size-4 text-muted-foreground" />}
              chevron={false}
            />
          ) : null}
          {edit.previewUrl ? (
            <ListRow
              href={edit.previewUrl}
              external
              icon={<ExternalLink />}
              tone="valid"
              title="Vercel preview"
              details="This edit, deployed on its own"
              chevron={false}
            />
          ) : open ? (
            <ListRow
              icon={<ExternalLink />}
              tone="muted"
              title="Vercel preview"
              details="Not ready yet: tap Check again in a minute"
            />
          ) : null}
          {edit.approvedBy ? (
            <ListRow
              title={edit.status === "rejected" ? "Rejected by" : "Approved by"}
              details={`${personName(people.get(edit.approvedBy))}${edit.decidedAt ? ` · ${formatDateTime(edit.decidedAt, user.timeZone)}` : ""}`}
            />
          ) : null}
          {edit.mergedAt ? <ListRow title="Merged" details={formatDateTime(edit.mergedAt, user.timeZone)} /> : null}
          {edit.summary ? <ListRow title="Note from the author" body={edit.summary} /> : null}
          {edit.notes ? <ListRow title="Reviewer note" body={edit.notes} /> : null}
        </ListGroup>
      </PageSection>

      {open && (admin || edit.prNumber) ? (
        <PageSection id="review" title="Review">
          <div className="surface p-4 md:p-5">
            {admin ? null : (
              <p className="mb-3 text-[0.9375rem] text-muted-foreground">Only admins can approve or reject edits.</p>
            )}
            <EditActions
              id={edit.id}
              canApprove={admin && edit.status === "waiting"}
              canReject={admin}
              decideBlocked={decideBlocked}
              open={open}
            />
          </div>
        </PageSection>
      ) : null}

      <PageSection id="changes" title="Changes">
        <div className="grid gap-4">
          {edit.files.map((f) => (
            <DiffView key={f.path} path={f.path} before={f.before} after={f.after} />
          ))}
        </div>
      </PageSection>

      {reports.length ? (
        <PageSection id="reports" title="Linked reports">
          <p className="mb-3 text-sm text-muted-foreground">
            Marked Fixed (and the students told) when this edit is merged.
          </p>
          <ListGroup>
            {reports.map((r) => (
              <ListRow
                key={r.id}
                href={adminRoutes.report(r.id)}
                icon={<Flag />}
                tone="gold"
                title={r.locationLabel}
                details={r.message}
                trailing={<AdminReportStatus status={r.status} />}
              />
            ))}
          </ListGroup>
        </PageSection>
      ) : null}
    </>
  );
}
