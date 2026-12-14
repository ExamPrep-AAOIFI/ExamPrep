import Link from "next/link";
import { Suspense } from "react";

import { BrandMark } from "@/components/brand-mark";
import { HeaderNav } from "@/components/main-nav";
import { NotificationBell } from "@/components/notification-bell";
import type { AppMode } from "@/lib/mode";
import type { NavItem } from "@/lib/navigation";

import { ModeBadge } from "./mode/mode-badge";

/**
 * Slim app header: wordmark home link, the main links (laptop only; phones
 * and tablets use the bottom bar) and, for signed-in users, the
 * notifications bell. Theme and text size are in Profile →
 * Appearance.
 */
export function SiteHeader({ nav }: { nav: Record<AppMode, NavItem[]> }) {
  return (
    // Full width at every size: the bottom border and the row run edge to
    // edge, so the bell sits at the right edge (no max-width on the row).
    <header data-site-header="" className="w-full border-b border-border/70">
      <div className="flex h-14 w-full items-center justify-between gap-3 px-4 sm:px-6">
        <Link
          href="/"
          className="-mx-2 flex min-h-11 items-center gap-2.5 rounded-md px-2 font-serif text-lg font-semibold tracking-tight text-heading"
        >
          <BrandMark />
          StudyHub
          <ModeBadge />
        </Link>
        <div className="flex items-center gap-1 lg:gap-3">
          <Suspense fallback={null}>
            <HeaderNav navs={nav} />
          </Suspense>
          {/* Reads the URL and the login session: streams in. */}
          <Suspense fallback={null}>
            <NotificationBell />
          </Suspense>
        </div>
      </div>
    </header>
  );
}
