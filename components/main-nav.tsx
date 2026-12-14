"use client";

import {
  BookOpen,
  CircleUser,
  Dumbbell,
  House,
  LibraryBig,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { hidesBottomNav } from "@/lib/focus-routes";
import { t } from "@/lib/i18n";
import type { AppMode } from "@/lib/mode";
import type { NavItem, NavKey } from "@/lib/navigation";

import { useAppMode } from "./mode/use-app-mode";
import { cn } from "@/lib/utils";

const ICONS: Record<NavKey, LucideIcon> = {
  home: House,
  learn: BookOpen,
  practice: Dumbbell,
  flashcards: LibraryBig,
  challenge: Trophy,
  profile: CircleUser,
};

/** Whether `item` is the section the reader is in. */
function isActive(item: NavItem, pathname: string): boolean {
  if (item.key === "home") return pathname === "/";
  if (item.key === "flashcards") return pathname.startsWith("/practice/flashcards");
  if (item.key === "learn") {
    // The standards list and everything inside a standard.
    return (
      pathname === item.href ||
      pathname.startsWith(`${item.href}/`) ||
      pathname.startsWith("/standards/")
    );
  }
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

/**
 * The floating menu for phones and tablets: a glass pill above the bottom
 * edge, the current section in a raised circle, labels under the icons.
 * Hidden from `lg` up (the header shows the links) and on focus routes
 * (lessons, quizzes, exams), which have their own bars.
 *
 * `data-bottom-nav` gives <body> matching padding, so nothing hides under
 * the pill, and raises notices above it (see "Bottom bars" in
 * app/globals.css). The pill keeps clear of the iPhone home bar with
 * env(safe-area-inset-bottom). Labels stop growing at 12px so five of
 * them fit on a 320px phone at the largest text size.
 */
export function BottomNav({ navs }: { navs: Record<AppMode, NavItem[]> }) {
  const pathname = usePathname();
  const items = navs[useAppMode()];
  if (hidesBottomNav(pathname)) return null;

  return (
    <nav
      aria-label={t("nav.main")}
      data-bottom-nav=""
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-2 pb-[var(--bottom-nav-gap)] min-[400px]:px-3 lg:hidden"
    >
      <ul
        data-bottom-nav-pill=""
        className="glass pointer-events-auto mx-auto flex h-[var(--bottom-nav-pill)] max-w-md items-stretch rounded-full border border-hairline p-1 shadow-lift"
      >
        {items.map((item) => {
          const Icon = ICONS[item.key];
          const active = isActive(item, pathname);
          return (
            <li key={item.key} className="min-w-0 flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-full min-h-11 flex-col items-center justify-center gap-0.5 rounded-full text-[min(0.6875rem,12px)] leading-tight font-medium tracking-[-0.01em] outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/40",
                  active ? "text-heading" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "grid size-9 shrink-0 place-items-center rounded-full transition-[background-color,color,box-shadow] duration-200",
                    active && "bg-pill text-pill-foreground shadow-soft",
                  )}
                >
                  <Icon className="size-5" strokeWidth={active ? 2.25 : 2} />
                </span>
                <span className="max-w-full truncate">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** The same links inline in the header, from `lg` up. */
export function HeaderNav({ navs }: { navs: Record<AppMode, NavItem[]> }) {
  const pathname = usePathname();
  const items = navs[useAppMode()];
  return (
    <nav aria-label={t("nav.main")} className="hidden lg:block">
      <ul className="glass flex items-center gap-1 rounded-full border border-hairline p-1">
        {items.map((item) => {
          const active = isActive(item, pathname);
          return (
            <li key={item.key}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-10 items-center rounded-full px-4 text-sm font-medium transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40",
                  active
                    ? "bg-pill text-pill-foreground shadow-soft"
                    : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
                )}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
