"use client";

import {
  ArrowLeftRight,
  CircleCheck,
  CircleX,
  Search,
  SearchX,
  X,
} from "lucide-react";
import { useDeferredValue, useMemo, useRef, useState } from "react";

import { ReportButton } from "@/components/report/report-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Term, TermCategory } from "@/lib/content/types";
import { cn } from "@/lib/utils";

import { Arabic } from "./arabic";
import { ClauseChips } from "./clause-chip";
import { TermChip } from "./term-chip";

type Filter = "all" | TermCategory;

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "arabic", label: "Arabic terms" },
  { value: "finance", label: "Finance terms" },
];

/** Lower case, no accents or apostrophes: "Qabḍ" and "'Iwaḍ" match "qabd", "iwad". */
function normalise(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/['‘’ʿʾ`]/g, "")
    .toLowerCase()
    .trim();
}

export function TermsBrowser({
  terms,
  standard,
  standardLabel,
}: {
  terms: Term[];
  /** The standard's slug, for "Report a problem". */
  standard: string;
  standardLabel: string;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const deferredQuery = useDeferredValue(query);
  const inputRef = useRef<HTMLInputElement>(null);

  const index = useMemo(
    () =>
      terms.map((t) => ({
        term: t,
        haystack: normalise([t.term, ...t.search, t.meaning].join(" ")),
      })),
    [terms],
  );

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: terms.length, arabic: 0, finance: 0 };
    for (const t of terms) c[t.category]++;
    return c;
  }, [terms]);

  const results = useMemo(() => {
    const words = normalise(deferredQuery).split(/\s+/).filter(Boolean);
    return index
      .filter(({ term }) => filter === "all" || term.category === filter)
      .filter(({ haystack }) => words.every((w) => haystack.includes(w)))
      .map(({ term }) => term);
  }, [index, filter, deferredQuery]);

  function showTerm(name: string) {
    setFilter("all");
    setQuery(name.replace(/\s*\(.*\)$/, ""));
    inputRef.current?.scrollIntoView({ block: "center" });
  }

  return (
    <div className="space-y-6">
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
            placeholder="Search terms, spellings or meanings"
            aria-label="Search terms"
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

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="group"
            aria-label="Filter by category"
            className="inline-flex rounded-xl border border-border bg-muted p-1"
          >
            {FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                aria-pressed={filter === f.value}
                onClick={() => setFilter(f.value)}
                className={cn(
                  "inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-medium transition-[color,background-color,box-shadow] duration-200 sm:px-4",
                  filter === f.value
                    ? "bg-card text-foreground shadow-soft ring-1 ring-primary/25 dark:bg-secondary dark:text-secondary-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {f.label}
                <span className="text-xs text-muted-foreground tabular-nums">
                  {counts[f.value]}
                </span>
              </button>
            ))}
          </div>
          <p aria-live="polite" className="text-sm text-muted-foreground">
            {results.length} {results.length === 1 ? "term" : "terms"}
          </p>
        </div>
      </div>

      {results.length > 0 ? (
        <ul className="grid gap-4 md:grid-cols-2">
          {results.map((term) => (
            <li key={term.id} id={`term-${term.id}`} className="flex scroll-mt-24">
              <TermCard
                term={term}
                standard={standard}
                standardLabel={standardLabel}
                onShowTerm={showTerm}
              />
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border px-6 py-14 text-center">
          <SearchX aria-hidden className="size-8 text-muted-foreground" />
          <p className="font-serif text-lg font-semibold text-heading">No terms match</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            Try a plain spelling without accents, for example “qabd” or “riba”.
          </p>
          <Button
            variant="outline"
            onClick={() => {
              setQuery("");
              setFilter("all");
            }}
          >
            Show all terms
          </Button>
        </div>
      )}
    </div>
  );
}

export function TermCard({
  term,
  standard,
  standardLabel,
  onShowTerm,
  preview = false,
}: {
  term: Term;
  standard: string;
  standardLabel: string;
  onShowTerm: (name: string) => void;
  /** The admin editor's preview: no Report button. */
  preview?: boolean;
}) {
  return (
    <article className="flex w-full flex-col gap-4 rounded-lg border border-border bg-card p-5 shadow-soft md:p-6">
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0 space-y-1.5">
          <h2 className="text-[1.3125rem] leading-snug font-semibold">{term.term}</h2>
          <p className="text-xs font-medium tracking-[0.1em] text-muted-foreground uppercase">
            {term.category === "arabic" ? "Arabic term" : "Finance term"}
          </p>
        </div>
        {term.arabic ? (
          <Arabic className="shrink-0 pt-0.5 text-[1.625rem] leading-tight text-primary">
            {term.arabic}
          </Arabic>
        ) : null}
      </header>

      <p className="text-[1.0625rem] leading-relaxed">{term.meaning}</p>

      <dl className="space-y-3 text-[0.9375rem] leading-relaxed">
        {term.example ? (
          <Row icon={<CircleCheck className="size-4 text-valid" />} label="Example">
            {term.example}
          </Row>
        ) : null}
        {term.nonExample ? (
          <Row icon={<CircleX className="size-4 text-invalid" />} label="Not an example">
            {term.nonExample}
          </Row>
        ) : null}
        {term.opposite ? (
          <Row icon={<ArrowLeftRight className="size-4 text-muted-foreground" />} label="Opposite">
            {term.opposite}
          </Row>
        ) : null}
      </dl>

      {term.clauses.length > 0 || term.related.length > 0 ? (
        <footer className="mt-auto space-y-2 border-t border-border pt-4">
          {term.clauses.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span>In {standardLabel}</span>
              <ClauseChips clauses={term.clauses} />
            </div>
          ) : null}
          {term.related.length > 0 ? (
            <div className="flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
              <span className="mr-1">Related</span>
              {term.related.map((r) => (
                <TermChip key={r.id} onClick={() => onShowTerm(r.term)}>
                  {r.term}
                </TermChip>
              ))}
            </div>
          ) : null}
        </footer>
      ) : null}
      {preview ? null : (
        <div
          className={cn(
            "-mb-2 flex justify-end",
            term.clauses.length > 0 || term.related.length > 0 ? "-mt-2" : "mt-auto",
          )}
        >
          <ReportButton
            className="-mr-2"
            where={term.term}
            location={{ kind: "term", standard: term.home ?? standard, termId: term.id }}
          />
        </div>
      )}
    </article>
  );
}

function Row({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid grid-cols-[1rem_1fr] gap-x-2.5">
      <span aria-hidden className="pt-[0.3em]">
        {icon}
      </span>
      <div>
        <dt className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
          {label}
        </dt>
        <dd className="mt-0.5">{children}</dd>
      </div>
    </div>
  );
}
