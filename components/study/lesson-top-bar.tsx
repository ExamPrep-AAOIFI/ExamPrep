"use client";

import { ArrowLeft, ChevronDown, ListTree } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { AppearanceMenu } from "@/components/appearance/appearance-menu";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import type { TocItem } from "@/lib/content/types";
import { cn } from "@/lib/utils";

import { CardProgress, useCardDeck, ViewSwitch } from "./card-deck";
import { ReadingProgress } from "./reading-progress";
import { TocList } from "./toc-list";
import { useActiveHeading } from "./use-active-heading";

/**
 * Sticky bar on lesson pages: back link, title, the "Aa" text size and
 * theme menu, the "Read as one page" switch, progress (card dots, or a scroll bar in one-page mode) and, on
 * phones and tablets, a "Contents" menu for jumping between sections.
 */
export function LessonTopBar({
  backHref,
  backLabel,
  title,
  badge,
  toc,
  articleId,
}: {
  backHref: string;
  backLabel: string;
  title: string;
  /** Shown after the title, e.g. "Preview" for a locked lesson. */
  badge?: React.ReactNode;
  toc: TocItem[];
  articleId: string;
}) {
  const [open, setOpen] = useState(false);
  const ids = useMemo(() => toc.map((i) => i.id), [toc]);
  const active = useActiveHeading(ids);
  const { mode } = useCardDeck();

  return (
    <Collapsible open={open} onOpenChange={setOpen} asChild>
      <div className="sticky top-0 z-30 border-b border-border/70 bg-background/85 backdrop-blur-md supports-[backdrop-filter]:bg-background/75">
        <div className="relative mx-auto flex h-14 max-w-6xl items-center gap-2 px-3 sm:px-4">
          <Link
            href={backHref}
            className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-secondary-foreground"
          >
            <ArrowLeft aria-hidden className="size-4" />
            <span className="sr-only sm:not-sr-only">{backLabel}</span>
          </Link>
          <span aria-hidden className="hidden h-5 w-px bg-border sm:block" />
          <p className="min-w-0 flex-1 truncate px-1 font-serif text-[0.9375rem] font-semibold text-heading">
            {title}
          </p>
          {badge}
          {toc.length > 0 ? (
            <CollapsibleTrigger
              className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm font-medium transition-colors hover:bg-secondary hover:text-secondary-foreground data-[state=open]:bg-secondary data-[state=open]:text-secondary-foreground lg:hidden"
              aria-label="Lesson contents"
            >
              <ListTree aria-hidden className="size-4" />
              <span className="hidden sm:inline">Contents</span>
              <ChevronDown
                aria-hidden
                className={cn(
                  "size-4 transition-transform duration-200",
                  open && "rotate-180",
                )}
              />
            </CollapsibleTrigger>
          ) : null}
          <AppearanceMenu />
          <ViewSwitch />
          {mode === "page" ? <ReadingProgress targetId={articleId} /> : null}
        </div>
        {mode === "cards" ? (
          // Same columns as the page, so the dots sit over the lesson text.
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:grid lg:grid-cols-[minmax(0,36rem)_15rem] lg:justify-center lg:gap-14 xl:gap-20">
            <CardProgress className="mx-auto h-7 max-w-[36rem] pb-1 lg:mx-0" />
          </div>
        ) : null}
        <CollapsibleContent className="absolute inset-x-0 top-full overflow-hidden border-b border-border/70 bg-background shadow-soft data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 lg:hidden">
          <nav
            aria-label="Lesson contents"
            className="mx-auto max-h-[min(70dvh,32rem)] max-w-6xl overflow-y-auto px-4 py-3 sm:px-6"
          >
            <div className="border-l border-border">
              <TocList
                items={toc}
                active={active}
                onNavigate={() => setOpen(false)}
              />
            </div>
          </nav>
        </CollapsibleContent>
      </div>
    </Collapsible>
  );
}
