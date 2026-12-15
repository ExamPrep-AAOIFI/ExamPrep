import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AccountLinkTools, ConfirmEmailButton, CopyButton, MarkRequestDone } from "@/components/admin/account-help";
import { AdminHeader, AdminNotice, Pill } from "@/components/admin/admin-ui";
import { RoleControl, SuspendControl } from "@/components/admin/user-controls";
import { PageSection, PageShell } from "@/components/ui/page";
import { authStatuses } from "@/lib/admin/account-help";
import { requireAdmin } from "@/lib/admin/auth";
import { getAdminUser } from "@/lib/admin/data";
import { formatDateTime } from "@/lib/admin/format";
import { ROLE_LABELS } from "@/lib/admin/roles";
import { adminRoutes } from "@/lib/admin/routes";
import type { LoginHelpRequest } from "@/lib/login-help/data";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

import { AdminLoading } from "../../loading-text";

export const metadata: Metadata = { title: "User" };

export default function UserPage({ params, searchParams }: PageProps<"/admin/users/[id]">) {
  return (
    <PageShell width="narrow">
      <Suspense fallback={<AdminLoading />}>
        <UserDetail params={params} searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}

async function UserDetail({ params, searchParams }: Pick<PageProps<"/admin/users/[id]">, "params" | "searchParams">) {
  const admin = await requireAdmin();
  const { id } = await params;
  const requestId = (await searchParams).request;
  if (!getSupabaseEnv()) return <AdminNotice>Users aren&apos;t available: Supabase is not set up.</AdminNotice>;
  const supabase = await createClient();
  const user = await getAdminUser(supabase, id);
  if (!user) notFound();
  const status = (await authStatuses(supabase, [user.id])).get(user.id);
  const disabled = Boolean(user.suspendedAt) || Boolean(status?.disabled);
  const db = createAdminClient();
  const request = db && typeof requestId === "string" ? await loadRequest(db, requestId, user.email) : null;

  const isSelf = user.id === admin.id;
  const name = user.username ? `@${user.username}` : user.displayName || user.email;
  const facts: [string, string][] = [
    ["Email", user.email],
    ["Email confirmed", status ? (status.emailConfirmed ? "Yes" : "No") : "—"],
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
          disabled ? <Pill tone="invalid">Disabled</Pill> : <Pill tone="valid">Active</Pill>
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
        <CopyButton text={user.email} label="Copy email" className="mt-4" />
        {user.suspendedAt ? (
          <p className="mt-4 rounded-lg border border-invalid/40 bg-invalid-soft px-3.5 py-2.5 text-[0.9375rem] text-invalid-strong">
            Suspended {formatDateTime(user.suspendedAt, admin.timeZone)}
            {user.suspendedReason ? `: ${user.suspendedReason}` : ""}
          </p>
        ) : null}
      </section>

      {request ? (
        <PageSection id="request" title="Can't log in request">
          <div className="surface grid gap-3 p-4 md:p-5">
            <p className="text-sm text-muted-foreground">
              {request.name ? `${request.name} · ` : ""}
              {formatDateTime(request.created_at, admin.timeZone)}
            </p>
            <p className="rounded-lg bg-muted/60 px-3 py-2 text-[0.9375rem] whitespace-pre-wrap">{request.message}</p>
            {request.status === "new" ? (
              <MarkRequestDone id={request.id} />
            ) : (
              <p className="text-sm text-valid-strong">This request is done.</p>
            )}
          </div>
        </PageSection>
      ) : null}

      <PageSection id="account-help" title="Help them log in">
        <div className="surface grid gap-5 p-4 md:p-5">
          {db ? (
            <>
              <AccountLinkTools
                id={user.id}
                name={user.displayName}
                blocked={
                  user.role === "admin"
                    ? "For safety, links can't be made for admin accounts. They can use Forgot password."
                    : disabled
                      ? "This account is disabled. Enable it below before making a link."
                      : undefined
                }
              />
              <div className="border-t border-hairline pt-4">
                <ConfirmEmailButton id={user.id} confirmed={Boolean(status?.emailConfirmed)} />
              </div>
            </>
          ) : (
            <AdminNotice>This needs SUPABASE_SECRET_KEY on the server (Vercel → Settings → Environment Variables).</AdminNotice>
          )}
        </div>
      </PageSection>

      <PageSection id="role" title="Change role">
        <div className="surface p-4 md:p-5">
          <RoleControl id={user.id} name={name} role={user.role} isSelf={isSelf} />
        </div>
      </PageSection>

      <PageSection id="suspend" title="Disable or enable account">
        <div className="surface p-4 md:p-5">
          <SuspendControl
            id={user.id}
            name={name}
            suspended={disabled}
            canSuspend={!isSelf && user.role !== "admin"}
            why={isSelf ? "You cannot disable your own account." : "Admin accounts cannot be disabled. Change their role first."}
          />
        </div>
      </PageSection>
    </>
  );
}

/** The request, only when it belongs to this user's email. */
async function loadRequest(
  db: NonNullable<ReturnType<typeof createAdminClient>>,
  id: string,
  email: string,
): Promise<LoginHelpRequest | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await db
    .from("login_help_requests")
    .select("id, email, name, message, account_found, email_confirmed, status, handled_at, note, created_at")
    .eq("id", id)
    .maybeSingle();
  const row = data as LoginHelpRequest | null;
  return row && row.email.trim().toLowerCase() === email.trim().toLowerCase() ? row : null;
}
