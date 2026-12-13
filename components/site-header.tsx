import Link from "next/link";

import { ThemeToggle } from "@/components/theme-toggle";

/** Slim app header: wordmark home link and the theme switch. */
export function SiteHeader() {
  return (
    <header className="border-b border-border/70">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="-mx-2 flex min-h-11 items-center gap-2.5 rounded-md px-2 font-serif text-lg font-semibold tracking-tight"
        >
          <span
            aria-hidden
            className="grid size-7 place-items-center rounded-lg bg-primary text-sm text-primary-foreground"
          >
            C
          </span>
          CPSS Prep
        </Link>
        <ThemeToggle />
      </div>
    </header>
  );
}
