import { Mail, MessageSquareText, Paperclip } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { EmptyState } from "@/components/admin/admin-ui";
import { MessageStatus } from "@/components/help/message-status";
import { ProfileSubPage } from "@/components/profile/sub-page";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/admin/format";
import { getCurrentUser } from "@/lib/auth/profile";
import { topicLabel } from "@/lib/help/feedback";
import { getMyMessages } from "@/lib/profile/data";
import { profileRoutes } from "@/lib/profile/routes";
import { InboxTabs } from "@/components/notifications/inbox-tabs";

export const metadata: Metadata = { title: "My messages" };

export default function MyMessagesPage() {
  return (
    <ProfileSubPage title="My messages" description="What you sent us, and our replies.">
      <InboxTabs active="messages" className="mb-6" />
      <Messages />
    </ProfileSubPage>
  );
}

async function Messages() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const messages = await getMyMessages(user);

  if (messages === null) {
    return <EmptyState icon={<Mail />}>Messages aren&apos;t available yet. Please try again later.</EmptyState>;
  }
  if (messages.length === 0) {
    return (
      <div className="grid gap-4">
        <EmptyState icon={<Mail />}>
          You haven&apos;t sent us anything yet. Messages you send from Contact us, and our replies, show here.
        </EmptyState>
        <Button asChild size="lg" className="justify-self-start">
          <Link href={profileRoutes.contact()}>Contact us</Link>
        </Button>
      </div>
    );
  }

  return (
    <ul className="surface divide-y divide-border/70 overflow-hidden">
      {messages.map((m) => (
        <li key={m.id} id={`m-${m.id}`} className="scroll-mt-20 px-4 py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="leading-snug font-medium text-heading [overflow-wrap:anywhere]">{m.subject}</p>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {topicLabel(m.topic)} · {formatDate(m.createdAt, user.timeZone)}
              </p>
            </div>
            <MessageStatus status={m.status} />
          </div>
          <p className="mt-2 text-[0.9375rem] leading-relaxed whitespace-pre-line [overflow-wrap:anywhere]">{m.message}</p>
          {m.hasScreenshot ? (
            <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
              <Paperclip aria-hidden className="size-4" />
              Screenshot attached
            </p>
          ) : null}
          {m.reply ? (
            <div className="mt-3 flex gap-2 border-l-2 border-note pl-3 text-[0.9375rem]">
              <MessageSquareText aria-hidden className="mt-0.5 size-4 shrink-0 text-note-strong" />
              <div className="min-w-0">
                <p className="font-semibold text-note-strong">
                  From the StudyHub team
                  {m.repliedAt ? (
                    <span className="font-normal text-muted-foreground"> · {formatDate(m.repliedAt, user.timeZone)}</span>
                  ) : null}
                </p>
                <p className="mt-1 leading-relaxed whitespace-pre-line [overflow-wrap:anywhere]">{m.reply}</p>
              </div>
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
