import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AdminHeader, AdminNotice } from "@/components/admin/admin-ui";
import { ReplyForm } from "@/components/admin/inbox-forms";
import { MessageStatus } from "@/components/help/message-status";
import { PageSection, PageShell } from "@/components/ui/page";
import { requireStaff } from "@/lib/admin/auth";
import { getPeople, personName } from "@/lib/admin/data";
import { formatDateTime } from "@/lib/admin/format";
import { getInboxMessage, screenshotUrl } from "@/lib/admin/inbox";
import { adminRoutes } from "@/lib/admin/routes";
import { topicLabel } from "@/lib/help/feedback";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

import { AdminLoading } from "../../loading-text";

export const metadata: Metadata = { title: "Message" };

export default function InboxMessagePage({ params }: PageProps<"/admin/inbox/[id]">) {
  return (
    <PageShell width="narrow">
      <Suspense fallback={<AdminLoading />}>
        <MessageDetail params={params} />
      </Suspense>
    </PageShell>
  );
}

async function MessageDetail({ params }: Pick<PageProps<"/admin/inbox/[id]">, "params">) {
  const user = await requireStaff();
  const { id } = await params;
  if (!getSupabaseEnv()) {
    return <AdminNotice>The inbox isn&apos;t available: Supabase is not set up.</AdminNotice>;
  }
  const db = await createClient();
  const message = await getInboxMessage(db, id);
  if (!message) notFound();
  const [people, shot] = await Promise.all([
    getPeople(db, [message.userId, message.repliedBy ?? ""]),
    screenshotUrl(db, message.screenshotPath),
  ]);

  const facts: [string, React.ReactNode][] = [
    ["Topic", topicLabel(message.topic)],
    ["Sent by", personName(people.get(message.userId))],
    ["Sent", formatDateTime(message.createdAt, user.timeZone)],
    [
      "Build",
      <code key="b" className="text-sm break-all">
        {message.buildId ?? "—"}
      </code>,
    ],
    [
      "Replied",
      message.repliedAt
        ? `${formatDateTime(message.repliedAt, user.timeZone)} by ${message.repliedBy === user.id ? "you" : personName(people.get(message.repliedBy ?? ""))}`
        : "Not yet",
    ],
  ];

  return (
    <>
      <AdminHeader
        back={{ href: adminRoutes.inbox(), label: "Inbox" }}
        title={<span className="[overflow-wrap:anywhere]">{message.subject}</span>}
        description={topicLabel(message.topic)}
        action={<MessageStatus status={message.status} />}
      />

      <section aria-label="Message" className="surface mt-6 p-4 md:p-5">
        <p className="text-[1.0625rem] leading-relaxed whitespace-pre-line [overflow-wrap:anywhere]">{message.message}</p>
        {message.screenshotPath ? (
          shot ? (
            <a href={shot} target="_blank" rel="noopener noreferrer" className="mt-4 block">
              {/* eslint-disable-next-line @next/next/no-img-element -- private, signed Storage URL */}
              <img
                src={shot}
                alt="Screenshot the sender attached"
                className="max-h-96 w-auto max-w-full rounded-lg border border-border object-contain"
              />
              <span className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary">
                Open full size
                <ExternalLink aria-hidden className="size-3.5" />
              </span>
            </a>
          ) : (
            <p className="mt-4 text-sm text-muted-foreground">The screenshot could not be loaded.</p>
          )
        ) : null}
        <dl className="mt-5 grid gap-x-6 gap-y-3 border-t border-border/70 pt-4 text-[0.9375rem] sm:grid-cols-2">
          {facts.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
              <dd className="mt-0.5 text-heading [overflow-wrap:anywhere]">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <PageSection id="reply" title="Reply">
        <div className="surface p-4 md:p-5">
          <ReplyForm id={message.id} status={message.status} reply={message.reply} />
        </div>
      </PageSection>
    </>
  );
}
