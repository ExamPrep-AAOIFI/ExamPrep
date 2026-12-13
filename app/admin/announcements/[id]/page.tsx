import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AnnouncementForm } from "@/components/admin/announcement-form";
import { AdminHeader, AdminNotice } from "@/components/admin/admin-ui";
import { PageShell } from "@/components/ui/page";
import { requireAdmin } from "@/lib/admin/auth";
import { getAnnouncement } from "@/lib/admin/data";
import { adminRoutes } from "@/lib/admin/routes";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

import { AdminLoading } from "../../loading-text";

export const metadata: Metadata = { title: "Edit announcement" };

export default function EditAnnouncementPage({ params }: PageProps<"/admin/announcements/[id]">) {
  return (
    <PageShell className="lg:max-w-5xl">
      <Suspense fallback={<AdminLoading />}>
        <EditAnnouncement params={params} />
      </Suspense>
    </PageShell>
  );
}

async function EditAnnouncement({ params }: Pick<PageProps<"/admin/announcements/[id]">, "params">) {
  await requireAdmin();
  const { id } = await params;
  if (!getSupabaseEnv()) return <AdminNotice>Announcements aren&apos;t available: Supabase is not set up.</AdminNotice>;
  const announcement = await getAnnouncement(await createClient(), id);
  if (!announcement) notFound();
  return (
    <>
      <AdminHeader
        back={{ href: adminRoutes.announcements, label: "Announcements" }}
        title="Edit announcement"
        description="Users who already saw it won't see it again."
      />
      <div className="mt-6">
        <AnnouncementForm initial={announcement} />
      </div>
    </>
  );
}
