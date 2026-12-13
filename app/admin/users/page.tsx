import { Search, User, Users } from "lucide-react";
import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";

import { AdminHeader, AdminNotice, EmptyState, Pill } from "@/components/admin/admin-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { PageShell } from "@/components/ui/page";
import { requireAdmin } from "@/lib/admin/auth";
import { listUsers, USERS_PAGE_SIZE } from "@/lib/admin/data";
import { formatDate } from "@/lib/admin/format";
import { ROLE_LABELS } from "@/lib/admin/roles";
import { adminRoutes } from "@/lib/admin/routes";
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
  const { users, total, error } = await listUsers(await createClient(), q, page);
  const pages = Math.max(1, Math.ceil(total / USERS_PAGE_SIZE));

  return (
    <>
      <AdminHeader back={{ href: adminRoutes.home, label: "Admin" }} title="Users" description="Search by email or username." />

      <Form action={adminRoutes.users()} role="search" className="mt-6 flex gap-2">
        <label htmlFor="user-search" className="sr-only">
          Email or username
        </label>
        <Input id="user-search" name="q" type="search" defaultValue={q} placeholder="Email or username" autoComplete="off" />
        <Button type="submit" variant="outline">
          <Search aria-hidden />
          Search
        </Button>
      </Form>

      <div className="mt-6">
        {error ? (
          <AdminNotice>Users could not be loaded. Has the admin migration been run?</AdminNotice>
        ) : users.length === 0 ? (
          <EmptyState icon={<Users />}>{q ? `No users match “${q}”.` : "No users yet."}</EmptyState>
        ) : (
          <>
            <ListGroup label="Users">
              {users.map((u) => (
                <ListRow
                  key={u.id}
                  href={adminRoutes.user(u.id)}
                  icon={<User />}
                  tone={u.suspendedAt ? "muted" : u.role === "student" ? "soft" : "gold"}
                  title={
                    <span className="[overflow-wrap:anywhere]">
                      {u.username ? `@${u.username}` : u.displayName || "No username"}
                      {u.id === admin.id ? <span className="font-normal text-muted-foreground"> (you)</span> : null}
                    </span>
                  }
                  details={[
                    u.email,
                    `Joined ${formatDate(u.createdAt, admin.timeZone)}`,
                    `Active ${formatDate(u.lastActive ?? u.lastSignInAt, admin.timeZone)}`,
                  ].join(" · ")}
                  trailing={
                    <span className="flex flex-col items-end gap-1 sm:flex-row sm:items-center">
                      {u.suspendedAt ? <Pill tone="invalid">Suspended</Pill> : null}
                      {u.role !== "student" ? <Pill tone="gold">{ROLE_LABELS[u.role]}</Pill> : null}
                    </span>
                  }
                />
              ))}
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
    </>
  );
}
