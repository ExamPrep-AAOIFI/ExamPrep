import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";

import { NextLessonGuard } from "@/components/study/card-deck";
import { cn } from "@/lib/utils";

type PagerLink = { href: string; label: string; title: string };

/** Previous / next buttons at the end of a lesson. */
export function LessonPager({
  previous,
  next,
  lockableNext = false,
}: {
  previous?: PagerLink;
  next?: PagerLink;
  /** The next link is a lesson: shown locked until it opens. */
  lockableNext?: boolean;
}) {
  return (
    <nav
      aria-label="Lesson navigation"
      className="mt-16 grid gap-3 border-t border-border pt-8 sm:grid-cols-2 sm:gap-4"
    >
      {previous ? <PagerCard link={previous} direction="previous" /> : <span className="hidden sm:block" />}
      {next ? (
        lockableNext ? (
          <div className="sm:col-start-2">
            <NextLessonGuard title={next.title}>
              <PagerCard link={next} direction="next" />
            </NextLessonGuard>
          </div>
        ) : (
          <PagerCard link={next} direction="next" />
        )
      ) : null}
    </nav>
  );
}

function PagerCard({
  link,
  direction,
}: {
  link: PagerLink;
  direction: "previous" | "next";
}) {
  const isNext = direction === "next";
  const Icon = isNext ? ArrowRight : ArrowLeft;
  return (
    <Link
      href={link.href}
      rel={isNext ? "next" : "prev"}
      className={cn(
        "group flex min-h-20 flex-col justify-center gap-1 rounded-lg border border-border bg-card px-5 py-4 shadow-soft transition-[border-color,transform] duration-200 hover:border-primary/40 active:scale-[0.99]",
        isNext ? "items-end text-right sm:col-start-2" : "items-start",
        isNext && "border-primary/25 bg-secondary/40",
      )}
    >
      <span className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground group-hover:text-primary">
        {!isNext ? <Icon aria-hidden className="size-4 transition-transform group-hover:-translate-x-0.5" /> : null}
        {link.label}
        {isNext ? <Icon aria-hidden className="size-4 transition-transform group-hover:translate-x-0.5" /> : null}
      </span>
      <span className="font-serif text-[1.0625rem] leading-snug font-semibold text-heading">
        {link.title}
      </span>
    </Link>
  );
}
