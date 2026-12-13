"use client";

import { Bell } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { NOTIFICATIONS_EVENT } from "@/lib/notifications";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { cn } from "@/lib/utils";

/**
 * Bell in the header with the unread count, for signed-in users. Counted
 * with the browser client; row-level security limits it to the user's own
 * notifications. Re-counted after each navigation, on focus, and when the
 * notifications page marks them read.
 */
export function NotificationBell() {
  const pathname = usePathname();
  const [signedIn, setSignedIn] = useState(false);
  const [unread, setUnread] = useState(0);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const bump = () => setTick((t) => t + 1);
    const onVisible = () => document.visibilityState === "visible" && bump();
    window.addEventListener(NOTIFICATIONS_EVENT, bump);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener(NOTIFICATIONS_EVENT, bump);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  useEffect(() => {
    if (!getSupabaseEnv()) return;
    let cancelled = false;
    (async () => {
      const supabase = createClient();
      // For showing the bell only; the data itself is protected by RLS.
      const { data } = await supabase.auth.getSession();
      const userId = data.session?.user.id;
      if (!userId) {
        if (!cancelled) setSignedIn(false);
        return;
      }
      const { count, error } = await supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .is("read_at", null);
      if (cancelled) return;
      setSignedIn(true);
      setUnread(error ? 0 : (count ?? 0));
    })().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [pathname, tick]);

  if (!signedIn) return null;

  const label = unread > 0 ? `Notifications, ${unread} unread` : "Notifications";
  const active = pathname === "/notifications";
  return (
    <Link
      href="/notifications"
      aria-label={label}
      title={label}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative grid size-11 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-secondary-foreground",
        active && "text-primary",
      )}
    >
      <Bell aria-hidden className="size-5" />
      {unread > 0 ? (
        <span
          aria-hidden
          className="absolute top-1.5 right-1 grid h-[1.125rem] min-w-[1.125rem] place-items-center rounded-full bg-primary px-1 text-[0.6875rem] leading-none font-semibold text-primary-foreground tabular-nums"
        >
          {unread > 99 ? "99+" : unread}
        </span>
      ) : null}
    </Link>
  );
}
