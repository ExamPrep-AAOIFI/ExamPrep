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
 * Bottom tab bar for phones and tablets. Hidden from `lg` up (the header
 * shows the links) and on lesson pages, which have their own bars.
 *
 * `data-bottom-nav` adds matching padding to <body> and raises notices
 * above the bar (see "Bottom bars" in app/globals.css).
 */
export function BottomNav({ navs }: { navs: Record<AppMode, NavItem[]> }) {
  const pathname = usePathname();
  const items = navs[useAppMode()];
  if (hidesBottomNav(pathname)) return null;

  return (
    <nav
      aria-label={t("nav.main")}
      data-bottom-nav=""
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border/70 bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md supports-[backdrop-filter]:bg-background/80 lg:hidden"
    >
      <ul className="mx-auto flex h-[var(--bottom-nav-bar)] max-w-2xl items-stretch px-1">
        {items.map((item) => {
          const Icon = ICONS[item.key];
          const active = isActive(item, pathname);
          return (
            <li key={item.key} className="flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-full min-h-14 flex-col items-center justify-center gap-1 rounded-lg text-[0.6875rem] font-medium transition-colors",
                  active
                    ? "text-primary"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "absolute top-0 h-[3px] w-8 rounded-b-full bg-gold transition-opacity duration-200",
                    active ? "opacity-100" : "opacity-0",
                  )}
                />
                <span
                  className={cn(
                    "grid h-7 w-12 place-items-center rounded-full transition-colors duration-200",
                    active && "bg-secondary",
                  )}
                >
                  <Icon aria-hidden className="size-5" strokeWidth={active ? 2.25 : 2} />
                </span>
                {item.label}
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
      <ul className="flex items-center gap-1">
        {items.map((item) => {
          const active = isActive(item, pathname);
          return (
            <li key={item.key}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center rounded-lg px-3 text-sm font-medium transition-colors",
                  active
                    ? "bg-secondary text-secondary-foreground"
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
