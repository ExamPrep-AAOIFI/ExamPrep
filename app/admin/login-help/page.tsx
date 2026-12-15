import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AdminHeader, AdminNotice, EmptyState } from "@/components/admin/admin-ui";
import { LoginHelpActions } from "@/components/admin/login-help-actions";
import { PageShell } from "@/components/ui/page";
import { userIdsByEmail } from "@/lib/admin/account-help";
import { requireAdmin } from "@/lib/admin/auth";
import { formatDate } from "@/lib/admin/format";
import { adminRoutes } from "@/lib/admin/routes";
import { listLoginHelp } from "@/lib/login-help/data";
import { createAdminClient, MISSING_SECRET_MESSAGE } from "@/lib/supabase/admin";
import { cn } from "@/lib/utils";

import { AdminLoading } from "../loading-text";

export const metadata: Metadata = { title: "Can't log in" };

export default function LoginHelpAdminPage({ searchParams }: PageProps<"/admin/login-help">) {
  return (
    <PageShell>
      <Suspense fallback={<AdminLoading />}>
        <Requests searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}

async function Requests({ searchParams }: Pick<PageProps<"/admin/login-help">, "searchParams">) {
  await requireAdmin();
  const status = (await searchParams).status === "done" ? "done" : "new";
  const header = (
    <AdminHeader
      back={{ href: adminRoutes.home, label: "Admin" }}
      title="Can't log in"
      description="Requests from people who can't get into their account. Check the details, then confirm their email or send a reset link. Never ask for or set a password yourself."
    />
  );
  const db = createAdminClient();
  if (!db) return <>{header}<div className="mt-6"><AdminNotice>{MISSING_SECRET_MESSAGE}</AdminNotice></div></>;
  const { requests } = await listLoginHelp(db, status);
  const userIds = await userIdsByEmail(db, requests.map((r) => r.email));
  return (
    <>
      {header}
      <nav aria-label="Status" className="mt-6 flex gap-2">
        {(["new", "done"] as const).map((s) => (
          <Link
            key={s}
            href={`${adminRoutes.loginHelp}${s === "done" ? "?status=done" : ""}`}
            aria-current={status === s ? "page" : undefined}
            className={cn(
              "inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium",
              status === s ? "border-primary bg-primary text-primary-foreground" : "border-border",
            )}
          >
            {s === "new" ? "Waiting" : "Done"}
          </Link>
        ))}
      </nav>
      {requests.length === 0 ? (
        <div className="mt-6">
          <EmptyState>
            {status === "new"
              ? "No one is waiting. New requests appear here, and every admin gets a notification."
              : "Handled requests appear here."}
          </EmptyState>
        </div>
      ) : (
        <ul className="mt-6 grid gap-4">
          {requests.map((r) => (
            <li key={r.id} className="surface p-4 md:p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-semibold break-all">{r.email}</p>
                <span className="text-sm text-muted-foreground">{formatDate(r.created_at)}</span>
              </div>
              {r.name ? <p className="text-sm text-muted-foreground">{r.name}</p> : null}
              <p className="mt-2 text-sm">
                {r.account_found ? (r.email_confirmed ? "Account found · email confirmed" : "Account found · email NOT confirmed") : "No account with this email"}
              </p>
              {userIds.get(r.email.trim().toLowerCase()) ? (
                <Link
                  href={adminRoutes.user(userIds.get(r.email.trim().toLowerCase())!, r.id)}
                  className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-primary underline-offset-4 hover:underline"
                >
                  Open this user (copy a reset or login link)
                </Link>
              ) : (
                <p className="mt-2 text-sm font-medium text-invalid-strong">No user has this email right now.</p>
              )}
              <p className="mt-3 rounded-lg bg-muted/60 px-3 py-2 text-[0.9375rem] whitespace-pre-wrap">{r.message}</p>
              {r.status === "new" ? (
                <LoginHelpActions id={r.id} found={r.account_found} confirmed={r.email_confirmed} />
              ) : r.note ? (
                <p className="mt-3 text-sm text-muted-foreground">Note: {r.note}</p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
