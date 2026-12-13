import { GitPullRequest, PencilLine } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AdminHeader, AdminNotice, EmptyState } from "@/components/admin/admin-ui";
import { EditStatusPill, SelfApprovedPill } from "@/components/admin/edit-status";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { PageShell } from "@/components/ui/page";
import { requireStaff } from "@/lib/admin/auth";
import { getPeople, personName } from "@/lib/admin/data";
import { listEdits } from "@/lib/admin/edits";
import { formatDate } from "@/lib/admin/format";
import { hasGithubToken, MISSING_TOKEN_MESSAGE } from "@/lib/admin/github";
import { adminRoutes } from "@/lib/admin/routes";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

import { AdminLoading } from "../loading-text";

export const metadata: Metadata = { title: "Content edits" };

export default function EditsPage({ searchParams }: PageProps<"/admin/edits">) {
  return (
    <PageShell>
      <Suspense fallback={<AdminLoading />}>
        <Edits searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}

async function Edits({ searchParams }: Pick<PageProps<"/admin/edits">, "searchParams">) {
  await requireStaff();
  const view = (await searchParams).view === "history" ? "history" : "waiting";
  if (!getSupabaseEnv()) {
    return <AdminNotice>Content edits aren&apos;t available: Supabase is not set up.</AdminNotice>;
  }
  const db = await createClient();
  const { edits, error } = await listEdits(db, view);
  const people = await getPeople(db, edits.map((e) => e.authorId ?? ""));

  const tabs = [
    { value: "waiting", label: "Waiting for review" },
    { value: "history", label: "History" },
  ] as const;

  return (
    <>
      <AdminHeader
        back={{ href: adminRoutes.home, label: "Admin" }}
        title="Content edits"
        description="Each edit is a GitHub pull request. Admins approve; it is merged when the checks pass."
        action={
          <Link
            href={adminRoutes.content}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium hover:border-primary/40"
          >
            <PencilLine aria-hidden className="size-4" />
            Edit content
          </Link>
        }
      />
      {hasGithubToken() ? null : (
        <div className="mt-4">
          <AdminNotice>{MISSING_TOKEN_MESSAGE}</AdminNotice>
        </div>
      )}

      <nav aria-label="Edits" className="mt-6">
        <ul className="flex flex-wrap gap-2">
          {tabs.map((tab) => (
            <li key={tab.value}>
              <Link
                href={adminRoutes.edits({ view: tab.value === "history" ? "history" : undefined })}
                aria-current={view === tab.value ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors",
                  view === tab.value
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-foreground hover:border-primary/40",
                )}
              >
                {tab.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-4">
        {error ? (
          <AdminNotice>
            Could not load edits. If this is a new setup, run the migration 20261218000000_content_edits.sql.
          </AdminNotice>
        ) : edits.length === 0 ? (
          <EmptyState icon={<GitPullRequest aria-hidden />}>
            {view === "waiting" ? "No edits are waiting for review." : "No finished edits yet."}
          </EmptyState>
        ) : (
          <ListGroup>
            {edits.map((e) => (
              <ListRow
                key={e.id}
                href={adminRoutes.edit(e.id)}
                icon={<GitPullRequest />}
                tone={e.status === "merged" ? "valid" : e.status === "conflict" ? "muted" : "soft"}
                title={e.title}
                details={[
                  personName(people.get(e.authorId ?? "")),
                  formatDate(e.createdAt),
                  e.prNumber ? `PR #${e.prNumber}` : null,
                  e.reportIds.length ? `${e.reportIds.length} report${e.reportIds.length === 1 ? "" : "s"}` : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                trailing={
                  <span className="flex flex-col items-end gap-1">
                    <EditStatusPill status={e.status} />
                    {e.selfApproved ? <SelfApprovedPill /> : null}
                  </span>
                }
              />
            ))}
          </ListGroup>
        )}
      </div>
    </>
  );
}
