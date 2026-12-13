import type { Metadata } from "next";
import { Suspense } from "react";

import { AnnouncementForm } from "@/components/admin/announcement-form";
import { AdminHeader } from "@/components/admin/admin-ui";
import { PageShell } from "@/components/ui/page";
import { requireAdmin } from "@/lib/admin/auth";
import { adminRoutes } from "@/lib/admin/routes";

import { AdminLoading } from "../../loading-text";

export const metadata: Metadata = { title: "New announcement" };

export default function NewAnnouncementPage() {
  return (
    <PageShell className="lg:max-w-5xl">
      <Suspense fallback={<AdminLoading />}>
        <NewAnnouncement />
      </Suspense>
    </PageShell>
  );
}

async function NewAnnouncement() {
  await requireAdmin();
  return (
    <>
      <AdminHeader back={{ href: adminRoutes.announcements, label: "Announcements" }} title="New announcement" />
      <div className="mt-6">
        <AnnouncementForm />
      </div>
    </>
  );
}
