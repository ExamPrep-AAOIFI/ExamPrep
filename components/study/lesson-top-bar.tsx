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

import { CardProgress, useOptionalCardDeck, ViewSwitch } from "./card-deck";
import { ReadingProgress } from "./reading-progress";
import { TocList } from "./toc-list";
import { useActiveHeading } from "./use-active-heading";

/**
 * The compact sticky bar on lesson pages (and the lesson's Key points,
 * Terms and Quiz tabs): back arrow, the lesson title with a small grey line
 * under it ("SS 1 · Lesson 2 of 6"), "Contents" on phones and tablets, the
 * "Aa" menu (text size, theme and, on the Learn tab, "Read as one page"),
 * the tabs, and one thin progress line (cards, or scroll in one-page mode).
 */
export function LessonTopBar({
  backHref,
  backLabel,
  title,
  subline,
  tabs,
  toc = [],
  articleId,
}: {
  backHref: string;
  backLabel: string;
  title: string;
  subline: string;
  tabs: React.ReactNode;
  toc?: TocItem[];
  /** The article whose scroll fills the line in one-page mode. */
  articleId?: string;
}) {
  const [open, setOpen] = useState(false);
  const ids = useMemo(() => toc.map((i) => i.id), [toc]);
  const active = useActiveHeading(ids);
  const deck = useOptionalCardDeck();

  return (
    <Collapsible open={open} onOpenChange={setOpen} asChild>
      <div className="sticky top-0 z-30 border-b border-border/60 bg-background/90 backdrop-blur-md supports-[backdrop-filter]:bg-background/80">
        <div className="relative mx-auto max-w-6xl px-2 sm:px-4">
          <div className="flex h-14 items-center gap-1">
            <Link
              href={backHref}
              aria-label={`Back to ${backLabel}`}
              title={`Back to ${backLabel}`}
              className="grid size-11 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-secondary-foreground"
            >
              <ArrowLeft aria-hidden className="size-5" />
            </Link>
            <div className="min-w-0 flex-1 px-1">
              <p className="truncate font-serif text-[0.9375rem] leading-tight font-semibold text-heading">
                {title}
              </p>
              <p className="truncate text-xs text-muted-foreground">{subline}</p>
            </div>
            {toc.length > 0 ? (
              <CollapsibleTrigger
                className="flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-secondary-foreground data-[state=open]:bg-secondary data-[state=open]:text-secondary-foreground lg:hidden"
                aria-label="Lesson contents"
              >
                <ListTree aria-hidden className="size-4" />
                <ChevronDown
                  aria-hidden
                  className={cn("size-3.5 transition-transform duration-200", open && "rotate-180")}
                />
              </CollapsibleTrigger>
            ) : null}
            <AppearanceMenu extra={deck ? <ViewSwitch /> : undefined} />
          </div>
          <div className="px-2">{tabs}</div>
        </div>
        {deck && deck.mode !== "page" ? <CardProgress /> : null}
        {deck?.mode === "page" && articleId ? <ReadingProgress targetId={articleId} /> : null}
        {toc.length > 0 ? (
          <CollapsibleContent className="absolute inset-x-0 top-full overflow-hidden border-b border-border/70 bg-background shadow-soft data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 lg:hidden">
            <nav
              aria-label="Lesson contents"
              className="mx-auto max-h-[min(70dvh,32rem)] max-w-6xl overflow-y-auto px-4 py-3 sm:px-6"
            >
              <div className="border-l border-border">
                <TocList items={toc} active={active} onNavigate={() => setOpen(false)} />
              </div>
            </nav>
          </CollapsibleContent>
        ) : null}
      </div>
    </Collapsible>
  );
}
