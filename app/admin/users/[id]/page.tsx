import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AdminHeader, AdminNotice, Pill } from "@/components/admin/admin-ui";
import { RoleControl, SuspendControl } from "@/components/admin/user-controls";
import { PageSection, PageShell } from "@/components/ui/page";
import { requireAdmin } from "@/lib/admin/auth";
import { getAdminUser } from "@/lib/admin/data";
import { formatDateTime } from "@/lib/admin/format";
import { ROLE_LABELS } from "@/lib/admin/roles";
import { adminRoutes } from "@/lib/admin/routes";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

import { AdminLoading } from "../../loading-text";

export const metadata: Metadata = { title: "User" };

export default function UserPage({ params }: PageProps<"/admin/users/[id]">) {
  return (
    <PageShell width="narrow">
      <Suspense fallback={<AdminLoading />}>
        <UserDetail params={params} />
      </Suspense>
    </PageShell>
  );
}

async function UserDetail({ params }: Pick<PageProps<"/admin/users/[id]">, "params">) {
  const admin = await requireAdmin();
  const { id } = await params;
  if (!getSupabaseEnv()) return <AdminNotice>Users aren&apos;t available: Supabase is not set up.</AdminNotice>;
  const user = await getAdminUser(await createClient(), id);
  if (!user) notFound();

  const isSelf = user.id === admin.id;
  const name = user.username ? `@${user.username}` : user.displayName || user.email;
  const facts: [string, string][] = [
    ["Email", user.email],
    ["Name", user.displayName || "—"],
    ["Role", ROLE_LABELS[user.role]],
    ["Signed up", formatDateTime(user.createdAt, admin.timeZone)],
    ["Last login", formatDateTime(user.lastSignInAt, admin.timeZone)],
    ["Last activity", formatDateTime(user.lastActive, admin.timeZone)],
    ["Lessons passed", String(user.lessonsPassed)],
  ];

  return (
    <>
      <AdminHeader
        back={{ href: adminRoutes.users(), label: "Users" }}
        title={name}
        description={isSelf ? "This is you." : user.email}
        action={
          user.suspendedAt ? <Pill tone="invalid">Suspended</Pill> : <Pill tone="valid">Active</Pill>
        }
      />

      <section aria-label="Details" className="surface mt-6 p-4 md:p-5">
        <dl className="grid gap-x-6 gap-y-3 text-[0.9375rem] sm:grid-cols-2">
          {facts.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
              <dd className="mt-0.5 text-heading [overflow-wrap:anywhere]">{value}</dd>
            </div>
          ))}
        </dl>
        {user.suspendedAt ? (
          <p className="mt-4 rounded-lg border border-invalid/40 bg-invalid-soft px-3.5 py-2.5 text-[0.9375rem] text-invalid-strong">
            Suspended {formatDateTime(user.suspendedAt, admin.timeZone)}
            {user.suspendedReason ? `: ${user.suspendedReason}` : ""}
          </p>
        ) : null}
      </section>

      <PageSection id="role" title="Change role">
        <div className="surface p-4 md:p-5">
          <RoleControl id={user.id} name={name} role={user.role} isSelf={isSelf} />
        </div>
      </PageSection>

      <PageSection id="suspend" title="Suspension">
        <div className="surface p-4 md:p-5">
          <SuspendControl
            id={user.id}
            name={name}
            suspended={Boolean(user.suspendedAt)}
            canSuspend={!isSelf && user.role !== "admin"}
            why={isSelf ? "You cannot suspend yourself." : "Admins cannot be suspended. Change their role first."}
          />
        </div>
      </PageSection>
    </>
  );
}
