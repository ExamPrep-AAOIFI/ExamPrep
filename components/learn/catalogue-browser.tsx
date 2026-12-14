"use client";

import { ChevronDown, Info, Lock, Search, SearchX, X } from "lucide-react";
import { useDeferredValue, useMemo, useRef, useState } from "react";

import { Arabic } from "@/components/study/arabic";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { IconTile, ListGroup, ListRow } from "@/components/ui/list-row";
import {
  STANDARD_STATUS_LABELS,
  type StandardStatus,
} from "@/lib/learning/types";
import { cn } from "@/lib/utils";

import { useAppMode } from "../mode/use-app-mode";

/*
 * Learn: every standard in the catalogue. Available ones open their page;
 * "Coming soon" ones open a small sheet and never a lesson. Search by
 * number or title, and filter chips. Statuses come from the server
 * (null while loading or when signed out).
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

export function CatalogueBrowser({
  items,
  statuses,
  signedIn,
}: {
  items: CatalogueItem[];
  /** By number; null while loading or signed out. */
  statuses: Record<number, StandardStatus> | null;
  signedIn: boolean | null;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  // One layout per mode: normal mode lists all 61 in AAOIFI number order;
  // CPSS mode groups them into the pathway's themed modules.
  const mode = useAppMode();
  const view = mode === "cpss" ? "pathway" : "number";
  // Modules start open when they hold a standard you can study now.
  const [expanded, setExpanded] = useState<Set<number>>(
    () => new Set(items.filter((i) => i.href && i.module).map((i) => i.module!.index)),
  );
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

  const statusOf = (item: CatalogueItem): StandardStatus | null =>
    item.href ? (statuses?.[item.number] ?? null) : null;

  const matches = (item: CatalogueItem, f: Filter) => {
    if (f === "all") return true;
    if (f === "available") return Boolean(item.href);
    if (f === "coming_soon") return !item.href;
    return statusOf(item) === f;
  };

  const counts = Object.fromEntries(
    FILTERS.map((f) => [f, items.filter((i) => matches(i, f)).length]),
  ) as Record<Filter, number>;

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
  const shown = results.filter((i) => matches(i, filter));
  // Without a search, standards are grouped by pathway module (content/pathway.yaml).
  const grouped =
    view === "pathway" && !query.trim() && shown.every((i) => i.module);
  const groups: { index: number; title: string; items: CatalogueItem[] }[] = [];
  for (const item of shown) {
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

  const renderRow = (item: CatalogueItem) => {
    const status = statusOf(item);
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
        tone="primary"
        title={title}
        details={[
          `${item.lessonCount} ${item.lessonCount === 1 ? "lesson" : "lessons"}`,
          status ? STANDARD_STATUS_LABELS[status] : null,
        ]
          .filter(Boolean)
          .join(" · ")}
      />
    ) : (
      <ListRow
        key={item.number}
        onSelect={() => setOpen(item)}
        icon={item.number}
        tone="muted"
        title={title}
        details="Coming soon"
        trailing={
          <Lock
            aria-label="Not available yet"
            className="size-4 text-muted-foreground"
          />
        }
        chevron={false}
        className="opacity-70"
      />
    );
  };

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

      <div className="flex min-h-11 items-center justify-between gap-3 px-1">
        <p aria-live="polite" className="text-sm text-muted-foreground">
        {shown.length} {shown.length === 1 ? "standard" : "standards"}
        {(filter === "in_progress" || filter === "completed") &&
        signedIn === false
          ? " · log in to see your progress"
          : ""}
        </p>
        {view === "pathway" && grouped ? (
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
        ) : null}
      </div>
      {view === "pathway" && grouped && why ? (
        <p
          id="why-modules"
          className="surface px-4 py-3 text-sm leading-relaxed text-muted-foreground"
        >
          The CPSS pathway puts the 61 standards into 11 themed modules,
          foundations first, so each one builds on what you learned before. A
          standard opens once you pass the one before it.
        </p>
      ) : null}

      {shown.length > 0 ? (
        grouped ? (
          <div className="grid gap-3">
            {groups.map((group) => {
              const openCount = group.items.filter((i) => i.href).length;
              const isOpen = filter !== "all" || expanded.has(group.index);
              const panel = `module-${group.index}`;
              return (
                <section key={group.title} className="surface overflow-hidden">
                  <h2 className="font-sans">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panel}
                      onClick={() => toggle(group.index)}
                      className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-secondary/40"
                    >
                      <IconTile tone={openCount ? "gold" : "muted"} className="font-serif text-base">
                        {group.index}
                      </IconTile>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[0.9375rem] leading-snug font-medium text-heading">
                          {group.title}
                        </span>
                        <span className="mt-0.5 block text-sm font-normal text-muted-foreground">
                          Module {group.index} · {group.items.length}{" "}
                          {group.items.length === 1 ? "standard" : "standards"}
                          {openCount ? ` · ${openCount} open` : ""}
                        </span>
                      </span>
                      <ChevronDown
                        aria-hidden
                        className={cn(
                          "size-5 shrink-0 text-muted-foreground transition-transform duration-200",
                          isOpen && "rotate-180",
                        )}
                      />
                    </button>
                  </h2>
                  {isOpen ? (
                    <ul
                      id={panel}
                      aria-label={group.title}
                      className="divide-y divide-hairline border-t border-hairline"
                    >
                      {group.items.map(renderRow)}
                    </ul>
                  ) : null}
                </section>
              );
            })}
          </div>
        ) : (
          <ListGroup label="Standards">
            {[...shown].sort((a, b) => a.number - b.number).map(renderRow)}
          </ListGroup>
        )
      ) : (
        <p className="surface flex items-start gap-2 px-4 py-3 text-[0.9375rem] text-muted-foreground">
          <SearchX aria-hidden className="mt-0.5 size-4 shrink-0" />
          No standards match. Try a number, such as 8, or part of a title.
        </p>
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
