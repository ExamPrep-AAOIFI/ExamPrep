import { Eye, GitPullRequest } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AdminHeader, AdminNotice, Pill, type PillTone } from "@/components/admin/admin-ui";
import { StatusSwitch } from "@/components/admin/status-switch";
import { PageSection, PageShell } from "@/components/ui/page";
import { requireAdmin } from "@/lib/admin/auth";
import { hasGithubToken, MISSING_TOKEN_MESSAGE } from "@/lib/admin/github";
import { publishGroups, STATUS_LABELS } from "@/lib/admin/publishing";
import { adminRoutes } from "@/lib/admin/routes";
import type { ContentStatus } from "@/lib/content/types";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

import { AdminLoading } from "../loading-text";

export const metadata: Metadata = { title: "Publishing" };

export default function PublishPage() {
  return (
    <PageShell>
      <Suspense fallback={<AdminLoading />}>
        <Publish />
      </Suspense>
    </PageShell>
  );
}

const TONES: Record<ContentStatus, PillTone> = {
  draft: "muted",
  in_review: "gold",
  approved: "gold",
  published: "valid",
};

async function Publish() {
  await requireAdmin();
  const groups = publishGroups();

  // Status changes still waiting, by file.
  const pending = new Map<string, { id: string; title: string }>();
  if (getSupabaseEnv()) {
    const db = await createClient();
    const { data } = await db
      .from("content_edits")
      .select("id, title, location")
      .eq("kind", "publish")
      .in("status", ["waiting", "approved", "conflict"]);
    for (const row of data ?? []) {
      const path = (row.location as { path?: string } | null)?.path;
      if (path) pending.set(path, { id: String(row.id), title: String(row.title) });
    }
  }
  const canSubmit = hasGithubToken();

  return (
    <>
      <AdminHeader
        back={{ href: adminRoutes.home, label: "Admin" }}
        title="Publishing"
        description="Students see only Published content. Each change is a pull request, approved like an edit; it goes live after the merge and the next deployment."
      />
      {canSubmit ? null : (
        <div className="mt-4">
          <AdminNotice>{MISSING_TOKEN_MESSAGE}</AdminNotice>
        </div>
      )}
      {groups.map((group) => (
        <PageSection key={group.standard} id={`publish-${group.standard}`} title={`${group.label}: ${group.title}`}>
          <ul className="surface divide-y divide-border/70">
            {group.items.map((item) => {
              const waiting = pending.get(item.path);
              return (
                <li key={item.path} className="grid gap-3 px-4 py-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={item.previewHref}
                        className="inline-flex min-h-11 items-center gap-1.5 font-medium text-heading underline-offset-4 hover:underline"
                      >
                        <Eye aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                        {item.label}
                      </Link>
                      <Pill tone={TONES[item.status]}>{STATUS_LABELS[item.status]}</Pill>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {item.details} ·{" "}
                      {item.visible ? (
                        <span className="text-valid-strong">Students see it</span>
                      ) : (
                        <span>Hidden from students{item.hiddenBecause ? `: ${item.hiddenBecause}` : ""}</span>
                      )}
                    </p>
                    {waiting ? (
                      <Link
                        href={adminRoutes.edit(waiting.id)}
                        className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary"
                      >
                        <GitPullRequest aria-hidden className="size-4" />
                        Change waiting: {waiting.title}
                      </Link>
                    ) : null}
                  </div>
                  <StatusSwitch
                    path={item.path}
                    current={item.status}
                    label={item.label}
                    disabled={!canSubmit || Boolean(waiting)}
                  />
                </li>
              );
            })}
          </ul>
        </PageSection>
      ))}
    </>
  );
}
