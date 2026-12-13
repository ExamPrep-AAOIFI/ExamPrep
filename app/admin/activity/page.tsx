import { Activity, Flag, Megaphone, PencilLine, ShieldBan, UserCog } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AdminHeader, AdminNotice, EmptyState, Field, selectClass } from "@/components/admin/admin-ui";
import { FilterForm } from "@/components/admin/filter-form";
import { Button } from "@/components/ui/button";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { PageShell } from "@/components/ui/page";
import { ACTIVITY_ACTIONS, activityDetails, activityLabel } from "@/lib/admin/activity";
import { requireAdmin } from "@/lib/admin/auth";
import { getActivityActors, getPeople, listActivity, personName, UUID } from "@/lib/admin/data";
import { formatDateTime } from "@/lib/admin/format";
import { adminRoutes } from "@/lib/admin/routes";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

import { AdminLoading } from "../loading-text";

export const metadata: Metadata = { title: "Activity log" };

export default function ActivityPage({ searchParams }: PageProps<"/admin/activity">) {
  return (
    <PageShell>
      <Suspense fallback={<AdminLoading />}>
        <ActivityLog searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}

function iconFor(action: string) {
  if (action.startsWith("report")) return <Flag />;
  if (action.startsWith("announcement")) return <Megaphone />;
  if (action.startsWith("edit") || action.startsWith("publish")) return <PencilLine />;
  if (action === "suspend" || action === "unsuspend") return <ShieldBan />;
  if (action === "role_change") return <UserCog />;
  return <Activity />;
}

function targetHref(type: string | null, id: string | null): string | undefined {
  if (!id) return undefined;
  if (type === "report" && UUID.test(id)) return adminRoutes.report(id);
  if (type === "user" && UUID.test(id)) return adminRoutes.user(id);
  if (type === "announcement" && UUID.test(id)) return adminRoutes.announcement(id);
  return undefined;
}

async function ActivityLog({ searchParams }: Pick<PageProps<"/admin/activity">, "searchParams">) {
  const admin = await requireAdmin();
  const params = await searchParams;
  const action = typeof params.action === "string" && params.action in ACTIVITY_ACTIONS ? params.action : undefined;
  const actor = typeof params.actor === "string" && UUID.test(params.actor) ? params.actor : undefined;
  const page = Math.max(1, Math.min(1000, Number(params.page) || 1));

  if (!getSupabaseEnv()) return <AdminNotice>The activity log isn&apos;t available: Supabase is not set up.</AdminNotice>;
  const db = await createClient();
  const [{ entries, hasMore, error }, actors] = await Promise.all([
    listActivity(db, { action, actor, page }),
    getActivityActors(db),
  ]);
  const people = await getPeople(db, entries.map((e) => e.actorId ?? ""));

  return (
    <>
      <AdminHeader
        back={{ href: adminRoutes.home, label: "Admin" }}
        title="Activity log"
        description="Every admin and reviewer action, newest first. Only admins can see this."
      />

      <div className="mt-6">
        <FilterForm action={adminRoutes.activity()} label="Filter the activity log">
          <Field id="filter-action" label="Action">
            <select id="filter-action" name="action" defaultValue={action ?? ""} className={selectClass}>
              <option value="">All actions</option>
              {Object.entries(ACTIVITY_ACTIONS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field id="filter-actor" label="Who">
            <select id="filter-actor" name="actor" defaultValue={actor ?? ""} className={selectClass}>
              <option value="">Everyone</option>
              {actors.map((p) => (
                <option key={p.id} value={p.id}>
                  {personName(p)}
                </option>
              ))}
            </select>
          </Field>
          <Button type="submit" variant="outline" className="lg:col-start-4">
            Apply
          </Button>
        </FilterForm>
      </div>

      <div className="mt-6">
        {error ? (
          <AdminNotice>The activity log could not be loaded. Has the admin migration been run?</AdminNotice>
        ) : entries.length === 0 ? (
          <EmptyState icon={<Activity />}>Nothing logged{action || actor ? " for these filters" : " yet"}.</EmptyState>
        ) : (
          <ListGroup label="Activity">
            {entries.map((e) => {
              const detail = activityDetails(e.action, e.details);
              return (
                <ListRow
                  key={e.id}
                  href={targetHref(e.targetType, e.targetId)}
                  icon={iconFor(e.action)}
                  tone="soft"
                  title={
                    <>
                      {activityLabel(e.action)}
                      {e.targetLabel ? <span className="font-normal text-muted-foreground">: {e.targetLabel}</span> : null}
                    </>
                  }
                  details={[
                    e.actorId ? personName(people.get(e.actorId)) : "SQL Editor or server",
                    formatDateTime(e.createdAt, admin.timeZone),
                  ].join(" · ")}
                  body={detail ? <span className="text-sm text-muted-foreground [overflow-wrap:anywhere]">{detail}</span> : undefined}
                />
              );
            })}
          </ListGroup>
        )}
        {page > 1 || hasMore ? (
          <div className="mt-3 flex justify-end gap-2">
            {page > 1 ? (
              <Button asChild variant="outline" size="sm">
                <Link href={adminRoutes.activity({ action, actor, page: String(page - 1) })}>Newer</Link>
              </Button>
            ) : null}
            {hasMore ? (
              <Button asChild variant="outline" size="sm">
                <Link href={adminRoutes.activity({ action, actor, page: String(page + 1) })}>Older</Link>
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </>
  );
}
