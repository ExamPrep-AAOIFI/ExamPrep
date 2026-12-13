import { Inbox, Paperclip } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AdminHeader, AdminNotice, EmptyState, Field, selectClass } from "@/components/admin/admin-ui";
import { FilterForm } from "@/components/admin/filter-form";
import { MessageStatus } from "@/components/help/message-status";
import { Button } from "@/components/ui/button";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { PageShell } from "@/components/ui/page";
import { requireStaff } from "@/lib/admin/auth";
import { getPeople, personName } from "@/lib/admin/data";
import { formatDate } from "@/lib/admin/format";
import { INBOX_PAGE_SIZE, listInbox, parseInboxFilters } from "@/lib/admin/inbox";
import { adminRoutes } from "@/lib/admin/routes";
import { FEEDBACK_STATUS_LABELS, FEEDBACK_STATUSES, FEEDBACK_TOPICS, topicLabel } from "@/lib/help/feedback";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

import { AdminLoading } from "../loading-text";

export const metadata: Metadata = { title: "Inbox" };

export default function InboxPage({ searchParams }: PageProps<"/admin/inbox">) {
  return (
    <PageShell>
      <Suspense fallback={<AdminLoading />}>
        <InboxList searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}

async function InboxList({ searchParams }: Pick<PageProps<"/admin/inbox">, "searchParams">) {
  const user = await requireStaff();
  const filters = parseInboxFilters(await searchParams);
  if (!getSupabaseEnv()) {
    return <AdminNotice>The inbox isn&apos;t available: Supabase is not set up.</AdminNotice>;
  }
  const db = await createClient();
  const { messages, error } = await listInbox(db, filters);
  const people = await getPeople(db, messages.map((m) => m.userId));
  const tabs = [{ value: undefined, label: "All" }, ...FEEDBACK_STATUSES.map((s) => ({ value: s, label: FEEDBACK_STATUS_LABELS[s] }))];

  return (
    <>
      <AdminHeader
        back={{ href: adminRoutes.home, label: "Admin" }}
        title="Inbox"
        description="Messages from Contact us and Request a feature. Newest first."
      />

      <nav aria-label="Status" className="-mx-4 mt-6 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <ul className="flex gap-2">
          {tabs.map((tab) => {
            const active = filters.status === tab.value;
            return (
              <li key={tab.label}>
                <Link
                  href={adminRoutes.inbox({ status: tab.value, topic: filters.topic })}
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
        <FilterForm action={adminRoutes.inbox()} label="Filter messages">
          {filters.status ? <input type="hidden" name="status" value={filters.status} /> : null}
          <Field id="filter-topic" label="Topic">
            <select id="filter-topic" name="topic" defaultValue={filters.topic ?? ""} className={selectClass}>
              <option value="">All topics</option>
              {FEEDBACK_TOPICS.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </Field>
          <Button type="submit" variant="outline">
            Apply
          </Button>
        </FilterForm>
      </div>

      <div className="mt-6">
        {error ? (
          <AdminNotice>
            Messages could not be loaded. Has the Contact us migration
            (supabase/migrations/20261220000000_feedback.sql) been run?
          </AdminNotice>
        ) : messages.length === 0 ? (
          <EmptyState icon={<Inbox />}>No messages match these filters.</EmptyState>
        ) : (
          <>
            <ListGroup label="Messages">
              {messages.map((m) => (
                <ListRow
                  key={m.id}
                  href={adminRoutes.inboxMessage(m.id)}
                  icon={m.screenshotPath ? <Paperclip /> : <Inbox />}
                  tone={m.status === "new" ? "primary" : "soft"}
                  title={<span className="[overflow-wrap:anywhere]">{m.subject}</span>}
                  details={[topicLabel(m.topic), personName(people.get(m.userId)), formatDate(m.createdAt, user.timeZone)].join(" · ")}
                  trailing={<MessageStatus status={m.status} />}
                  body={<span className="line-clamp-2 whitespace-pre-line">{m.message}</span>}
                />
              ))}
            </ListGroup>
            <p className="mt-3 px-1 text-sm text-muted-foreground">
              {messages.length === INBOX_PAGE_SIZE
                ? `Showing the newest ${INBOX_PAGE_SIZE}. Use the filters to narrow the list.`
                : `${messages.length} ${messages.length === 1 ? "message" : "messages"}.`}
            </p>
          </>
        )}
      </div>
    </>
  );
}
