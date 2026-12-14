import { Bell, BellOff } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getCurrentUser } from "@/lib/auth/profile";
import { createClient } from "@/lib/supabase/server";
import {
  NotificationList,
  type NotificationRow,
} from "@/components/notifications/notification-list";

import { MarkRead } from "./mark-read";
import { InboxTabs } from "@/components/notifications/inbox-tabs";

export const metadata: Metadata = { title: "Notifications" };

export default function NotificationsPage() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 animate-fade-in px-4 pt-8 pb-20 sm:px-6 md:pt-12">
      <h1 className="flex items-center gap-3 text-[2.5rem] leading-[1.05] font-normal tracking-tight text-heading md:text-[3rem]">
        <Bell aria-hidden className="size-7 text-gold" />
        Inbox
      </h1>
      <InboxTabs active="notifications" className="mt-5" />
      <Suspense
        fallback={
          <p className="mt-6 text-muted-foreground" role="status">
            Loading…
          </p>
        }
      >
        <Notifications />
      </Suspense>
    </main>
  );
}

async function Notifications() {
  // proxy.ts already sends signed-out visitors to /login; check again here.
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notifications")
    .select("id, type, title, body, link, read_at, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(50);
  const rows = (data ?? []) as NotificationRow[];

  if (error) {
    return (
      <p className="mt-6 rounded-lg border border-warning bg-warning-soft px-4 py-3 text-warning-strong">
        Notifications aren&apos;t available yet. Please try again later.
      </p>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="mt-8 flex flex-col items-center gap-3 rounded-xl border border-dashed border-border px-6 py-14 text-center">
        <BellOff aria-hidden className="size-8 text-muted-foreground" />
        <p className="font-serif text-lg font-semibold text-heading">
          Nothing here yet
        </p>
        <p className="max-w-sm text-[0.9375rem] text-muted-foreground">
          When we fix something you reported, we&apos;ll tell you here.
        </p>
      </div>
    );
  }

  return (
    <>
      {rows.some((r) => !r.read_at) ? <MarkRead /> : null}
      <NotificationList rows={rows} />
    </>
  );
}
