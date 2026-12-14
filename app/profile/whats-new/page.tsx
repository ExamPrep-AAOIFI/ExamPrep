import { ArrowRight, ExternalLink, Megaphone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { EmptyState, Pill } from "@/components/admin/admin-ui";
import { ProfileSubPage } from "@/components/profile/sub-page";
import { PageSection } from "@/components/ui/page";
import { formatDate } from "@/lib/admin/format";
import { getCurrentUser } from "@/lib/auth/profile";
import { getWhatsNew, type WhatsNewItem } from "@/lib/profile/data";
import { InboxTabs } from "@/components/notifications/inbox-tabs";

export const metadata: Metadata = { title: "What's new" };

export default function WhatsNewPage() {
  return (
    <ProfileSubPage title="What's new" description="Announcements from the StudyHub team.">
      <InboxTabs active="news" className="mb-6" />
      <WhatsNew />
    </ProfileSubPage>
  );
}

async function WhatsNew() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const items = await getWhatsNew();
  if (items === null) {
    return <EmptyState icon={<Megaphone />}>Announcements aren&apos;t available yet. Please try again later.</EmptyState>;
  }
  if (items.length === 0) {
    return <EmptyState icon={<Megaphone />}>No announcements yet. News from the team will show here.</EmptyState>;
  }
  const live = items.filter((i) => i.live);
  const past = items.filter((i) => !i.live);
  return (
    <>
      {live.length ? (
        <PageSection id="now" title="Now" className="mt-0">
          <List items={live} zone={user.timeZone} />
        </PageSection>
      ) : null}
      {past.length ? (
        <PageSection id="earlier" title="Earlier" className={live.length ? undefined : "mt-0"}>
          <List items={past} zone={user.timeZone} />
        </PageSection>
      ) : null}
    </>
  );
}

function List({ items, zone }: { items: WhatsNewItem[]; zone: string | null }) {
  return (
    <ul className="surface divide-y divide-border/70 overflow-hidden">
      {items.map((a) => {
        const external = a.link?.startsWith("https://");
        return (
          <li key={a.id} className="px-4 py-4">
            <div className="flex items-start justify-between gap-3">
              <p className="leading-snug font-medium text-heading [overflow-wrap:anywhere]">{a.title}</p>
              {a.live ? <Pill tone="gold">New</Pill> : null}
            </div>
            <p className="mt-0.5 text-sm text-muted-foreground">{formatDate(a.startsAt, zone)}</p>
            <p className="mt-2 text-[0.9375rem] leading-relaxed whitespace-pre-line [overflow-wrap:anywhere]">{a.message}</p>
            {a.link ? (
              external ? (
                <a
                  href={a.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary hover:underline"
                >
                  Open link
                  <ExternalLink aria-hidden className="size-4" />
                </a>
              ) : (
                <Link href={a.link} className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary hover:underline">
                  Open
                  <ArrowRight aria-hidden className="size-4" />
                </Link>
              )
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
