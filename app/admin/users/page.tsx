import { History, KeyRound, Search, User, Users } from "lucide-react";
import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";

import { CopyButton } from "@/components/admin/account-help";
import { AdminHeader, AdminNotice, EmptyState, Pill } from "@/components/admin/admin-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { IconTile, ListGroup, ListNote, ListRow } from "@/components/ui/list-row";
import { PageSection, PageShell } from "@/components/ui/page";
import { authStatuses, recentAccountHelp, userIdsByEmail } from "@/lib/admin/account-help";
import { ACCOUNT_HELP_ACTIONS } from "@/lib/admin/account-help-labels";
import { requireAdmin } from "@/lib/admin/auth";
import { listUsers, USERS_PAGE_SIZE } from "@/lib/admin/data";
import { formatDate, formatDateTime } from "@/lib/admin/format";
import { ROLE_LABELS } from "@/lib/admin/roles";
import { adminRoutes } from "@/lib/admin/routes";
import type { CurrentUser } from "@/lib/auth/profile";
import { listLoginHelp } from "@/lib/login-help/data";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

import { AdminLoading } from "../loading-text";

export const metadata: Metadata = { title: "Users" };

export default function UsersPage({ searchParams }: PageProps<"/admin/users">) {
  return (
    <PageShell>
      <Suspense fallback={<AdminLoading />}>
        <UsersList searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}

async function UsersList({ searchParams }: Pick<PageProps<"/admin/users">, "searchParams">) {
  const admin = await requireAdmin();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const page = Math.max(1, Math.min(1000, Number(params.page) || 1));

  if (!getSupabaseEnv()) return <AdminNotice>Users aren&apos;t available: Supabase is not set up.</AdminNotice>;
  const supabase = await createClient();
  const { users, total, error } = await listUsers(supabase, q, page);
  const statuses = await authStatuses(supabase, users.map((u) => u.id));
  const pages = Math.max(1, Math.ceil(total / USERS_PAGE_SIZE));
  const db = createAdminClient();

  return (
    <>
      <AdminHeader
        back={{ href: adminRoutes.home, label: "Admin" }}
        title="Users"
        description="Search by email or username. Open a user to copy a reset or login link for them."
      />

      {db ? (
        <OpenRequests db={db} admin={admin} />
      ) : (
        <div className="mt-6">
          <AdminNotice>
            Links, email confirmation and login-help requests need SUPABASE_SECRET_KEY on the server (Vercel → Settings →
            Environment Variables).
          </AdminNotice>
        </div>
      )}

      <PageSection id="search" title="Find a user">
        <Form action={adminRoutes.users()} role="search" className="flex gap-2">
          <label htmlFor="user-search" className="sr-only">
            Email or username
          </label>
          <Input id="user-search" name="q" type="search" defaultValue={q} placeholder="Email or username" autoComplete="off" />
          <Button type="submit" variant="outline">
            <Search aria-hidden />
            Search
          </Button>
        </Form>

        <div className="mt-4">
          {error ? (
            <AdminNotice>Users could not be loaded. Has the admin migration been run?</AdminNotice>
          ) : users.length === 0 ? (
            <EmptyState icon={<Users />}>{q ? `No users match “${q}”.` : "No users yet."}</EmptyState>
          ) : (
            <>
              <ListGroup label="Users">
                {users.map((u) => {
                  const status = statuses.get(u.id);
                  const disabled = Boolean(u.suspendedAt) || Boolean(status?.disabled);
                  return (
                    <li key={u.id} className="flex min-w-0 flex-col gap-2 py-1 sm:flex-row sm:items-center sm:pr-3">
                      <Link
                        href={adminRoutes.user(u.id)}
                        className="group flex min-h-16 min-w-0 flex-1 items-center gap-3.5 px-4 py-3 transition-colors hover:bg-secondary/40"
                      >
                        <IconTile tone={disabled ? "muted" : u.role === "student" ? "soft" : "gold"}>
                          <User />
                        </IconTile>
                        <span className="min-w-0 flex-1">
                          <span className="block leading-snug font-medium text-heading [overflow-wrap:anywhere]">
                            {u.username ? `@${u.username}` : u.displayName || "No username"}
                            {u.id === admin.id ? <span className="font-normal text-muted-foreground"> (you)</span> : null}
                          </span>
                          <span className="mt-0.5 block text-sm text-muted-foreground [overflow-wrap:anywhere]">{u.email}</span>
                          <span className="mt-0.5 block text-sm text-muted-foreground">
                            Last sign-in {formatDate(u.lastSignInAt, admin.timeZone)}
                          </span>
                          <span className="mt-1.5 flex flex-wrap gap-1.5">
                            <Pill tone={u.role === "student" ? "muted" : "gold"}>{ROLE_LABELS[u.role]}</Pill>
                            {status ? (
                              status.emailConfirmed ? (
                                <Pill tone="valid">Email confirmed</Pill>
                              ) : (
                                <Pill tone="warning">Email not confirmed</Pill>
                              )
                            ) : null}
                            {disabled ? <Pill tone="invalid">Disabled</Pill> : <Pill tone="valid">Active</Pill>}
                          </span>
                        </span>
                      </Link>
                      <div className="px-4 pb-2 sm:p-0">
                        <CopyButton text={u.email} label="Copy email" className="w-full sm:w-auto" />
                      </div>
                    </li>
                  );
                })}
              </ListGroup>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 px-1 text-sm text-muted-foreground">
                <p>
                  {total} {total === 1 ? "user" : "users"}
                  {pages > 1 ? ` · page ${page} of ${pages}` : ""}
                </p>
                {pages > 1 ? (
                  <div className="flex gap-2">
                    {page > 1 ? (
                      <Button asChild variant="outline" size="sm">
                        <Link href={adminRoutes.users({ q, page: String(page - 1) })}>Previous</Link>
                      </Button>
                    ) : null}
                    {page < pages ? (
                      <Button asChild variant="outline" size="sm">
                        <Link href={adminRoutes.users({ q, page: String(page + 1) })}>Next</Link>
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </>
          )}
        </div>
      </PageSection>

      <RecentHelp supabase={supabase} admin={admin} />
    </>
  );
}

/** Open "Can't log in" requests: tap one to open that user. */
async function OpenRequests({ db, admin }: { db: NonNullable<ReturnType<typeof createAdminClient>>; admin: CurrentUser }) {
  const { requests, error } = await listLoginHelp(db, "new");
  if (error) return null;
  const ids = await userIdsByEmail(db, requests.map((r) => r.email));
  return (
    <PageSection
      id="requests"
      title={`Can't log in requests${requests.length ? ` (${requests.length})` : ""}`}
      action={
        <Link href={adminRoutes.loginHelp} className="text-sm font-medium text-primary underline-offset-4 hover:underline">
          All requests
        </Link>
      }
    >
      {requests.length === 0 ? (
        <EmptyState icon={<KeyRound />}>No one is waiting for help.</EmptyState>
      ) : (
        <ListGroup label="Open requests">
          {requests.map((r) => {
            const userId = ids.get(r.email.trim().toLowerCase());
            const details = `${r.name ? `${r.name} · ` : ""}${formatDateTime(r.created_at, admin.timeZone)}`;
            return userId ? (
              <ListRow
                key={r.id}
                href={adminRoutes.user(userId, r.id)}
                icon={<KeyRound />}
                tone="gold"
                title={<span className="[overflow-wrap:anywhere]">{r.email}</span>}
                details={details}
                body={<span className="line-clamp-2 text-muted-foreground">{r.message}</span>}
              />
            ) : (
              <ListRow
                key={r.id}
                href={adminRoutes.loginHelp}
                icon={<KeyRound />}
                tone="muted"
                title={<span className="[overflow-wrap:anywhere]">{r.email}</span>}
                details={details}
                trailing={<Pill tone="invalid">No account</Pill>}
                body={
                  <span className="text-invalid-strong">
                    No user has this email. They may have used another email, or need to sign up.
                  </span>
                }
              />
            );
          })}
        </ListGroup>
      )}
    </PageSection>
  );
}

/** The last account help actions (account_help_log; RLS lets only admins read it). */
async function RecentHelp({ supabase, admin }: { supabase: Awaited<ReturnType<typeof createClient>>; admin: CurrentUser }) {
  const { entries, error } = await recentAccountHelp(supabase);
  return (
    <PageSection id="log" title="Recent account help">
      {error ? (
        <AdminNotice>The log could not be loaded. Has migration 20270109000000_account_help_log.sql been run?</AdminNotice>
      ) : entries.length === 0 ? (
        <EmptyState icon={<History />}>Links you make and accounts you change are listed here.</EmptyState>
      ) : (
        <ListGroup label="Recent account help">
          {entries.map((e) => (
            <ListRow
              key={e.id}
              href={e.userId ? adminRoutes.user(e.userId) : undefined}
              icon={<History />}
              tone="muted"
              title={ACCOUNT_HELP_ACTIONS[e.action] ?? e.action}
              details={`${e.userEmail || "Deleted user"} · by ${e.adminLabel || "an admin"} · ${formatDateTime(e.createdAt, admin.timeZone)}`}
            />
          ))}
          <ListNote>Generated links are never saved: only who made one, for whom, and when.</ListNote>
        </ListGroup>
      )}
    </PageSection>
  );
}
