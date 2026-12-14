"use client";

import { ArrowRight, ChevronDown, ChevronRight, Info, Lock, Search, SearchX, X } from "lucide-react";
import Link from "next/link";
import { useDeferredValue, useMemo, useRef, useState } from "react";

import { Arabic } from "@/components/study/arabic";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { IconTile, ListGroup, ListRow } from "@/components/ui/list-row";
import { Progress } from "@/components/ui/progress";
import {
  STANDARD_STATUS_LABELS,
  type StandardStatus,
} from "@/lib/learning/types";
import { cn } from "@/lib/utils";

import { useAppMode } from "../mode/use-app-mode";

/*
 * Learn (Pathway in CPSS mode): first what you can study now (CPSS: the
 * standard to continue as a card with a Continue button), then the rest:
 * CPSS mode shows the pathway's modules as short rows that open; normal
 * mode lists "Coming soon" by number. Standards not written yet are one
 * quiet line ("SS 57 · title") that opens a small sheet, never a lesson.
 * Searching or a filter chip shows one plain list. Progress comes from the
 * server (null while loading or when signed out).
 */

export type CatalogueItem = {
  /** Pathway module (1-based), or null. */
  module: { index: number; title: string } | null;
  number: number;
  label: string;
  title: string;
  arabicTitle: string | null;
  note: string | null;
  href: string | null;
  lessonCount: number;
};

/** One student's place in an available standard (from the server). */
export type StandardProgress = {
  status: StandardStatus;
  passed: number;
  total: number;
  /** The lesson to continue with, or null when every lesson is passed. */
  nextHref: string | null;
  nextPosition: number | null;
  /** False while the pathway keeps it closed. */
  open: boolean;
};

const FILTERS = [
  "all",
  "available",
  "in_progress",
  "completed",
  "coming_soon",
] as const;
type Filter = (typeof FILTERS)[number];
const FILTER_LABELS: Record<Filter, string> = {
  all: "All",
  available: "Available",
  in_progress: "In progress",
  completed: "Completed",
  coming_soon: "Coming soon",
};

/** Lower case, no accents or apostrophes. */
function normalise(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/['‘’ʿʾ`]/g, "")
    .toLowerCase()
    .trim();
}

/** "8", "ss8", "ss 08", "SS08" all find SS 8. */
function numberQuery(q: string): number | null {
  const m = /^(?:ss\s*)?0*(\d{1,2})$/.exec(q);
  return m ? Number(m[1]) : null;
}

const lessons = (n: number) => `${n} ${n === 1 ? "lesson" : "lessons"}`;

/** A section title: the same small heading as PageSection. */
function SectionTitle({
  id,
  children,
  action,
}: {
  id: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-3 flex min-h-11 items-center justify-between gap-3 px-1">
      <h2 id={id} className="font-sans text-[0.9375rem] font-semibold text-heading">
        {children}
      </h2>
      {action}
    </div>
  );
}

export function CatalogueBrowser({
  items,
  progress,
  signedIn,
}: {
  /** In pathway order. */
  items: CatalogueItem[];
  /** By number; null while loading or signed out. */
  progress: Record<number, StandardProgress> | null;
  signedIn: boolean | null;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  // One layout per mode: CPSS mode follows the pathway's themed modules;
  // normal mode keeps AAOIFI's numbers.
  const mode = useAppMode();
  const cpss = mode === "cpss";
  const [expanded, setExpanded] = useState<Set<number>>(() => new Set());
  // "Why modules?" is shown only when asked for.
  const [why, setWhy] = useState(false);
  const toggle = (index: number) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  const [open, setOpen] = useState<CatalogueItem | null>(null);
  const deferred = useDeferredValue(query);
  const inputRef = useRef<HTMLInputElement>(null);

  const progressOf = (item: CatalogueItem) =>
    item.href ? (progress?.[item.number] ?? null) : null;
  const statusOf = (item: CatalogueItem): StandardStatus | null =>
    progressOf(item)?.status ?? null;
  /** Available and not held closed by the pathway. */
  const isOpen = (item: CatalogueItem) =>
    Boolean(item.href) && (!cpss || progressOf(item)?.open !== false);

  const matches = (item: CatalogueItem, f: Filter) => {
    if (f === "all") return true;
    if (f === "available") return Boolean(item.href);
    if (f === "coming_soon") return !item.href;
    return statusOf(item) === f;
  };

  const counts = Object.fromEntries(
    FILTERS.map((f) => [f, items.filter((i) => matches(i, f)).length]),
  ) as Record<Filter, number>;

  const byMode = (list: CatalogueItem[]) =>
    cpss ? list : [...list].sort((a, b) => a.number - b.number);

  const results = useMemo(() => {
    const q = normalise(deferred);
    const n = numberQuery(q);
    const words = q.split(/\s+/).filter(Boolean);
    return items.filter((item) => {
      if (!q) return true;
      if (n != null) return item.number === n;
      const hay = normalise(`${item.label} ${item.title}`);
      return (
        words.every((w) => hay.includes(w)) ||
        (item.arabicTitle?.includes(deferred.trim()) ?? false)
      );
    });
  }, [items, deferred]);
  const shown = byMode(results.filter((i) => matches(i, filter)));
  // Searching or filtering shows one plain list; otherwise the page is
  // "Study now" (what you can open today) and then the rest.
  const browsing = !query.trim() && filter === "all";

  const available = byMode(items.filter(isOpen));
  // The hero: the standard in progress, else the first one not finished.
  const hero =
    cpss && progress
      ? (available.find((i) => statusOf(i) === "in_progress") ??
        available.find((i) => statusOf(i) !== "completed"))
      : undefined;
  const heroProgress = hero ? progressOf(hero) : null;
  const studyNow = available.filter((i) => i !== hero);

  const groups: { index: number; title: string; items: CatalogueItem[] }[] = [];
  for (const item of items) {
    if (!item.module) continue;
    const last = groups[groups.length - 1];
    if (last && last.index === item.module.index) last.items.push(item);
    else
      groups.push({
        index: item.module.index,
        title: item.module.title,
        items: [item],
      });
  }
  const grouped = cpss && items.every((i) => i.module);

  const detailsOf = (item: CatalogueItem) => {
    const status = statusOf(item);
    if (cpss && item.href && progressOf(item)?.open === false)
      return `${lessons(item.lessonCount)} · Opens after the standard before it`;
    return [lessons(item.lessonCount), status ? STANDARD_STATUS_LABELS[status] : null]
      .filter(Boolean)
      .join(" · ");
  };

  /** The full row: number tile, title, Arabic title, details. */
  const renderRow = (item: CatalogueItem) => {
    const title = (
      <>
        <span className="block">{item.title}</span>
        {item.arabicTitle ? (
          <Arabic className="mt-0.5 block text-left text-base font-normal text-muted-foreground">
            {item.arabicTitle}
          </Arabic>
        ) : null}
      </>
    );
    return item.href ? (
      <ListRow
        key={item.number}
        href={item.href}
        icon={item.number}
        tone={isOpen(item) ? "primary" : "soft"}
        title={title}
        details={detailsOf(item)}
      />
    ) : (
      <CompactRow key={item.number} item={item} onSelect={() => setOpen(item)} />
    );
  };

  /** Inside a module: open standards keep two lines, the rest one. */
  const renderModuleRow = (item: CatalogueItem) =>
    item.href ? (
      <li key={item.number} className="min-w-0">
        <Link
          href={item.href}
          className="group flex min-h-14 items-center gap-3 px-4 py-2.5 transition-colors hover:bg-secondary/40"
        >
          <span
            className={cn(
              "w-12 shrink-0 text-sm font-semibold tabular-nums",
              isOpen(item) ? "text-primary" : "text-muted-foreground",
            )}
          >
            SS {item.number}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block leading-snug font-medium text-heading">
              {item.title}
            </span>
            <span className="mt-0.5 block truncate text-sm text-muted-foreground">
              {detailsOf(item)}
            </span>
          </span>
          <ChevronRight
            aria-hidden
            className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5"
          />
        </Link>
      </li>
    ) : (
      <CompactRow key={item.number} item={item} onSelect={() => setOpen(item)} />
    );

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by number or title"
          aria-label="Search standards"
          autoComplete="off"
          spellCheck={false}
          className="h-12 rounded-xl pr-12 pl-11 text-base shadow-soft [&::-webkit-search-cancel-button]:hidden"
        />
        {query ? (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
            aria-label="Clear search"
            className="absolute top-1/2 right-1 grid size-11 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground hover:text-foreground"
          >
            <X aria-hidden className="size-4" />
          </button>
        ) : null}
      </div>

      <div
        role="group"
        aria-label="Filter standards"
        className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0"
      >
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
            className={cn(
              "inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors",
              filter === f
                ? "border-pill bg-pill text-pill-foreground"
                : "border-hairline bg-card text-muted-foreground hover:text-foreground",
            )}
          >
            {FILTER_LABELS[f]}
            <span
              className={cn(
                "text-xs tabular-nums",
                filter === f ? "opacity-80" : "",
              )}
            >
              {counts[f]}
            </span>
          </button>
        ))}
      </div>

      {browsing ? (
        <>
          <section aria-labelledby="study-now" className="pt-2">
            <SectionTitle id="study-now">
              {cpss ? "Study now" : "Available now"}
            </SectionTitle>
            {hero ? (
              <div className="surface surface-raised mb-3 p-4 md:p-5">
                <div className="flex items-center gap-3.5">
                  <IconTile tone="primary">{hero.number}</IconTile>
                  <div className="min-w-0 flex-1">
                    <p className="leading-snug font-medium text-heading">
                      {hero.title}
                    </p>
                    <p className="mt-0.5 truncate text-sm text-muted-foreground">
                      {heroProgress?.nextPosition
                        ? `Lesson ${heroProgress.nextPosition} of ${heroProgress.total}`
                        : lessons(hero.lessonCount)}
                      {heroProgress
                        ? ` · ${STANDARD_STATUS_LABELS[heroProgress.status]}`
                        : ""}
                    </p>
                  </div>
                </div>
                {heroProgress && heroProgress.total > 0 ? (
                  <Progress
                    className="mt-4"
                    value={(heroProgress.passed / heroProgress.total) * 100}
                    aria-label={`${heroProgress.passed} of ${heroProgress.total} lessons passed`}
                  />
                ) : null}
                <Button asChild className="mt-4 w-full sm:w-auto">
                  <Link href={heroProgress?.nextHref ?? hero.href!}>
                    {heroProgress?.status === "in_progress" ? "Continue" : "Start"}
                    <ArrowRight aria-hidden />
                  </Link>
                </Button>
              </div>
            ) : null}
            {studyNow.length > 0 ? (
              <ListGroup label={cpss ? "Study now" : "Available now"}>
                {studyNow.map(renderRow)}
              </ListGroup>
            ) : null}
          </section>

          {grouped ? (
            <section aria-labelledby="full-pathway" className="pt-4">
              <SectionTitle
                id="full-pathway"
                action={
                  <button
                    type="button"
                    aria-expanded={why}
                    aria-controls="why-modules"
                    onClick={() => setWhy((w) => !w)}
                    className="-mr-2 inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-2 text-sm font-medium text-primary hover:underline"
                  >
                    <Info aria-hidden className="size-4" />
                    Why modules?
                  </button>
                }
              >
                The full pathway
              </SectionTitle>
              {why ? (
                <p
                  id="why-modules"
                  className="surface mb-3 px-4 py-3 text-sm leading-relaxed text-muted-foreground"
                >
                  The CPSS pathway puts the 61 standards into 11 themed
                  modules, foundations first, so each one builds on what you
                  learned before. A standard opens once you pass the one
                  before it.
                </p>
              ) : null}
              <div className="surface divide-y divide-hairline overflow-hidden">
                {groups.map((group) => {
                  const ready = group.items.filter(isOpen).length;
                  const shownOpen = expanded.has(group.index);
                  const panel = `module-${group.index}`;
                  return (
                    <section key={group.title}>
                      <h3 className="font-sans">
                        <button
                          type="button"
                          aria-expanded={shownOpen}
                          aria-controls={panel}
                          onClick={() => toggle(group.index)}
                          className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-secondary/40"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block leading-snug font-medium text-heading">
                              {group.title}
                            </span>
                            <span className="mt-0.5 block text-sm font-normal text-muted-foreground">
                              Module {group.index} · {group.items.length}{" "}
                              {group.items.length === 1 ? "standard" : "standards"}
                            </span>
                          </span>
                          {ready ? (
                            <span className="shrink-0 rounded-full border border-gold px-2 py-0.5 text-xs font-medium text-gold-strong">
                              {ready} ready
                            </span>
                          ) : null}
                          <ChevronDown
                            aria-hidden
                            className={cn(
                              "size-5 shrink-0 text-muted-foreground transition-transform duration-200",
                              shownOpen && "rotate-180",
                            )}
                          />
                        </button>
                      </h3>
                      {shownOpen ? (
                        <ul
                          id={panel}
                          aria-label={group.title}
                          className="divide-y divide-hairline border-t border-hairline bg-muted/20"
                        >
                          {group.items.map(renderModuleRow)}
                        </ul>
                      ) : null}
                    </section>
                  );
                })}
              </div>
            </section>
          ) : (
            <section aria-labelledby="coming-soon" className="pt-4">
              <SectionTitle id="coming-soon">Coming soon</SectionTitle>
              <ul aria-label="Coming soon" className="surface divide-y divide-hairline overflow-hidden">
                {byMode(items.filter((i) => !i.href)).map((item) => (
                  <CompactRow key={item.number} item={item} onSelect={() => setOpen(item)} />
                ))}
              </ul>
            </section>
          )}
        </>
      ) : (
        <>
          <p aria-live="polite" className="px-1 text-sm text-muted-foreground">
            {shown.length} {shown.length === 1 ? "standard" : "standards"}
            {(filter === "in_progress" || filter === "completed") &&
            signedIn === false
              ? " · log in to see your progress"
              : ""}
          </p>
          {shown.length > 0 ? (
            <ListGroup label="Standards">{shown.map(renderRow)}</ListGroup>
          ) : (
            <p className="surface flex items-start gap-2 px-4 py-3 text-[0.9375rem] text-muted-foreground">
              <SearchX aria-hidden className="mt-0.5 size-4 shrink-0" />
              No standards match. Try a number, such as 8, or part of a title.
            </p>
          )}
        </>
      )}

      <Dialog
        open={open != null}
        onOpenChange={(o) => (o ? null : setOpen(null))}
      >
        <DialogContent>
          <DialogTitle>
            {open?.label}: {open?.title}
          </DialogTitle>
          <DialogDescription>
            We&apos;re writing this standard. It will appear here when it&apos;s
            ready.
          </DialogDescription>
          {open?.note ? (
            <p className="mt-4 border-l-2 border-gold pl-3 text-[0.9375rem] leading-relaxed">
              {open.note}
            </p>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** A standard not written yet: one quiet line that opens a small sheet. */
function CompactRow({
  item,
  onSelect,
}: {
  item: CatalogueItem;
  onSelect: () => void;
}) {
  return (
    <li className="min-w-0">
      <button
        type="button"
        onClick={onSelect}
        className="flex min-h-12 w-full items-center gap-3 px-4 py-2 text-left text-muted-foreground transition-colors hover:bg-secondary/40"
      >
        <span className="w-12 shrink-0 text-sm font-medium tabular-nums">
          SS {item.number}
        </span>
        <span className="min-w-0 flex-1 truncate text-[0.9375rem]">{item.title}</span>
        <Lock aria-label="Coming soon" className="size-4 shrink-0" />
      </button>
    </li>
  );
}
