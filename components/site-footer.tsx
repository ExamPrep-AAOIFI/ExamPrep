"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { hidesBottomNav } from "@/lib/focus-routes";
import { t } from "@/lib/i18n";
import { DISCLAIMER_SHORT } from "@/lib/legal";

/** A small footer on laptops: disclaimer line and legal links. Hidden on lessons and quizzes. */
export function SiteFooter() {
  const pathname = usePathname();
  if (hidesBottomNav(pathname)) return null;
  return (
    <footer className="hidden border-t border-border/70 lg:block">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-6 py-4 text-sm text-muted-foreground">
        <p>{DISCLAIMER_SHORT}</p>
        <nav aria-label={t("footer.legal")} className="flex shrink-0 items-center gap-1">
          {[
            ["/disclaimer", t("footer.disclaimer")],
            ["/privacy", t("footer.privacy")],
            ["/terms", t("footer.terms")],
          ].map(([href, label]) => (
            <Link
              key={href}
              href={href}
              className="flex min-h-11 items-center rounded-md px-2.5 hover:bg-secondary hover:text-secondary-foreground"
            >
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
