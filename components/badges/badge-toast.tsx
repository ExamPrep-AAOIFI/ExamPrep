"use client";

import { Award, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { checkMyBadges, type NewBadge } from "@/app/badges/actions";
import { BADGE_CHECK_EVERY_MS, BADGE_FIRST_DELAY_MS, BADGE_TOAST_MS, badgeById } from "@/lib/badges/settings";
import { isHeld } from "@/lib/focus-routes";
import { t, tn } from "@/lib/i18n";
import { profileRoutes } from "@/lib/profile/routes";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";

/** More new badges than this at once (e.g. the first check) become one summary toast. */
const MAX_SINGLE = 2;

/**
 * "Badge earned": a calm toast above the bottom bar. Badges are checked on
 * the server between pages (at most every BADGE_CHECK_EVERY_MS), never on a
 * quiz or focus screen; the toast waits until the student leaves one.
 */
export function BadgeToast() {
  const pathname = usePathname();
  const [queue, setQueue] = useState<NewBadge[][]>([]);
  const lastCheck = useRef(0);

  // Check after each navigation (throttled), when nothing needs focus.
  useEffect(() => {
    if (!getSupabaseEnv() || isHeld(pathname)) return;
    if (Date.now() - lastCheck.current < BADGE_CHECK_EVERY_MS) return;
    const timer = window.setTimeout(async () => {
      if (isHeld(pathname)) return;
      lastCheck.current = Date.now();
      try {
        const { data } = await createClient().auth.getSession();
        if (!data.session) return;
        const found = await checkMyBadges();
        if (found.length === 0) return;
        setQueue((q) => [...q, ...(found.length > MAX_SINGLE ? [found] : found.map((b) => [b]))]);
      } catch {
        // Offline: try again on a later page.
      }
    }, BADGE_FIRST_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  const current = queue[0];
  const held = isHeldSafe(pathname);

  useEffect(() => {
    if (!current || held) return;
    const timer = window.setTimeout(() => setQueue((q) => q.slice(1)), BADGE_TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [current, held]);

  if (!current || held) return null;
  const single = current.length === 1 ? badgeById(current[0].id) : undefined;
  const Icon = single?.icon ?? Award;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 z-40 flex justify-center px-4 animate-fade-in"
      style={{ bottom: "calc(var(--bottom-bar-height, 0px) + 1rem)" }}
    >
      <div className="surface flex w-full max-w-md items-center gap-3 p-3 pr-2">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gold-soft text-gold-strong">
          <Icon aria-hidden className="size-5" />
        </span>
        <Link
          href={profileRoutes.badges}
          onClick={() => setQueue((q) => q.slice(1))}
          className="min-w-0 flex-1 rounded-md py-1"
        >
          <span className="block text-sm text-muted-foreground">
            {single ? t("badges.earned") : tn("badges.earnedMany", current.length)}
          </span>
          <span className="block truncate font-medium text-heading">
            {single ? single.name : t("badges.seeAll")}
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setQueue((q) => q.slice(1))}
          aria-label={t("badges.dismiss")}
          className="flex size-11 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary"
        >
          <X aria-hidden className="size-4" />
        </button>
      </div>
    </div>
  );
}

/** isHeld reads the DOM; during the server render there is none. */
function isHeldSafe(pathname: string) {
  return typeof document === "undefined" ? true : isHeld(pathname);
}
