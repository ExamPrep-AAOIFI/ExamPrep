import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { Arabic } from "@/components/study/arabic";
import type { Standard } from "@/lib/content/types";
import { routes } from "@/lib/content/routes";

/** A standard in a list: label tile, title, Arabic title and lesson count. */
export function StandardCard({
  standard,
  lessonCount,
}: {
  standard: Standard;
  lessonCount: number;
}) {
  return (
    <Link
      href={routes.standard(standard.slug)}
      className="group flex items-center gap-5 rounded-xl border border-border bg-card p-5 shadow-soft transition-[border-color,transform] duration-200 hover:-translate-y-px hover:border-primary/35 active:translate-y-0 md:p-6"
    >
      <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-primary font-serif text-lg font-semibold text-primary-foreground">
        {standard.label}
      </span>
      <span className="min-w-0 flex-1 space-y-1">
        <span className="block font-serif text-xl leading-snug font-semibold text-heading">
          {standard.title}
        </span>
        {standard.arabicTitle ? (
          <Arabic className="block text-lg text-muted-foreground">
            {standard.arabicTitle}
          </Arabic>
        ) : null}
        <span className="block text-sm text-muted-foreground">
          {lessonCount} lessons
        </span>
      </span>
      <ArrowRight
        aria-hidden
        className="size-5 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-primary"
      />
    </Link>
  );
}
