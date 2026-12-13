import Link from "next/link";

import { BrandMark } from "@/components/brand-mark";
import { HeaderNav } from "@/components/main-nav";
import { ThemeToggle } from "@/components/theme-toggle";
import type { NavItem } from "@/lib/navigation";

/**
 * Slim app header: wordmark home link, the main links (laptop only; phones
 * and tablets use the bottom bar) and the theme switch.
 */
export function SiteHeader({ nav }: { nav: NavItem[] }) {
  return (
    <header className="border-b border-border/70">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="-mx-2 flex min-h-11 items-center gap-2.5 rounded-md px-2 font-serif text-lg font-semibold tracking-tight text-heading"
        >
          <BrandMark />
          StudyHub
        </Link>
        <div className="flex items-center gap-2">
          <HeaderNav items={nav} />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
