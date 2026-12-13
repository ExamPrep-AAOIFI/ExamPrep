import { Megaphone, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AdminHeader, AdminNotice, EmptyState, Pill, type PillTone } from "@/components/admin/admin-ui";
import { Button } from "@/components/ui/button";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { PageShell } from "@/components/ui/page";
import { announcementState, AUDIENCES } from "@/lib/admin/announcements";
import { requireAdmin } from "@/lib/admin/auth";
import { listAnnouncements } from "@/lib/admin/data";
import { formatDateTime } from "@/lib/admin/format";
import { adminRoutes } from "@/lib/admin/routes";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

import { AdminLoading } from "../loading-text";

export const metadata: Metadata = { title: "Announcements" };

const STATE: Record<ReturnType<typeof announcementState>, { label: string; tone: PillTone }> = {
  scheduled: { label: "Scheduled", tone: "info" },
  live: { label: "Live", tone: "valid" },
  ended: { label: "Ended", tone: "muted" },
};

export default function AnnouncementsPage() {
  return (
    <PageShell>
      <Suspense fallback={<AdminLoading />}>
        <Announcements />
      </Suspense>
    </PageShell>
  );
}

async function Announcements() {
  const admin = await requireAdmin();
  if (!getSupabaseEnv()) return <AdminNotice>Announcements aren&apos;t available: Supabase is not set up.</AdminNotice>;
  const { announcements, error } = await listAnnouncements(await createClient());

  return (
    <>
      <AdminHeader
        back={{ href: adminRoutes.home, label: "Admin" }}
        title="Announcements"
        description="Shown once to each user, as a sheet at the bottom of the screen."
        action={
          <Button asChild>
            <Link href={adminRoutes.newAnnouncement}>
              <Plus aria-hidden />
              New announcement
            </Link>
          </Button>
        }
      />
      <div className="mt-6">
        {error ? (
          <AdminNotice>Announcements could not be loaded. Please try again.</AdminNotice>
        ) : announcements.length === 0 ? (
          <EmptyState icon={<Megaphone />}>No announcements yet.</EmptyState>
        ) : (
          <ListGroup label="Announcements">
            {announcements.map((a) => {
              const state = STATE[announcementState(a)];
              return (
                <ListRow
                  key={a.id}
                  href={adminRoutes.announcement(a.id)}
                  icon={<Megaphone />}
                  tone={state.label === "Live" ? "gold" : "muted"}
                  title={a.title}
                  details={[
                    AUDIENCES.find((x) => x.value === a.audience)?.label,
                    `${formatDateTime(a.startsAt, admin.timeZone)}${a.endsAt ? ` – ${formatDateTime(a.endsAt, admin.timeZone)}` : ""}`,
                    `Seen by ${a.seen}`,
                  ].join(" · ")}
                  trailing={<Pill tone={state.tone}>{state.label}</Pill>}
                />
              );
            })}
          </ListGroup>
        )}
      </div>
    </>
  );
}
