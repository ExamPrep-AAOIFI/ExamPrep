"use client";

import { ArrowDown, ArrowLeft, ArrowRight, Lock, ScrollText } from "lucide-react";
import Link from "next/link";
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { Button } from "@/components/ui/button";
import type { CardMeta, CardType } from "@/lib/content/cards";

import { CardTools } from "./lesson-marks";
import { cn } from "@/lib/utils";

/*
 * The card-based lesson viewer. The lesson Markdown is rendered once on the
 * server, grouped into <section data-card> elements (see remark-lesson.ts);
 * this file decides which card is shown, and offers "Read as one page".
 */

export type ViewMode = "cards" | "page";
export type NextLink = { href: string; label: string; title: string };

// ---- "Read as one page", remembered per device -------------------------

const VIEW_KEY = "studyhub:lesson-view";
const VIEW_EVENT = "studyhub:lesson-view";

function readView(): ViewMode {
  try {
    return localStorage.getItem(VIEW_KEY) === "page" ? "page" : "cards";
  } catch {
    return "cards";
  }
}

function subscribeView(onChange: () => void) {
  window.addEventListener(VIEW_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(VIEW_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function saveView(mode: ViewMode) {
  try {
    localStorage.setItem(VIEW_KEY, mode);
  } catch {
    // Private mode: the choice lasts for this page only.
  }
  window.dispatchEvent(new Event(VIEW_EVENT));
}

// ---- Context ------------------------------------------------------------

type Deck = {
  cards: CardMeta[];
  index: number;
  mode: ViewMode;
  overview: React.ReactNode;
  quiz: React.ReactNode;
  next: NextLink;
  go: (index: number) => void;
  setMode: (mode: ViewMode) => void;
};

const DeckContext = createContext<Deck | null>(null);

/** The deck, or null outside a lesson's <CardDeck> (e.g. the Terms tab). */
export function useOptionalCardDeck(): Deck | null {
  return use(DeckContext);
}

export function useCardDeck(): Deck {
  const deck = use(DeckContext);
  if (!deck) throw new Error("useCardDeck must be used inside <CardDeck>");
  return deck;
}

/** Holds the current card and view mode for one lesson page. */
export function CardDeck({
  cards,
  overview,
  quiz = null,
  next,
  children,
}: {
  cards: CardMeta[];
  overview: React.ReactNode;
  /** The lesson quiz panel, shown at the end of the summary card. */
  quiz?: React.ReactNode;
  next: NextLink;
  children: React.ReactNode;
}) {
  const [index, setIndex] = useState(0);
  // The server and first paint use card mode; a saved "page" choice is
  // applied right after hydration.
  const mode = useSyncExternalStore<ViewMode>(subscribeView, readView, () => "cards");
  const moved = useRef(false);
  const anchor = useRef<string | null>(null);
  const last = cards.length - 1;

  const go = useCallback(
    (i: number) => {
      const target = Math.max(0, Math.min(last, i));
      moved.current = true;
      setIndex(target);
    },
    [last],
  );

  const setMode = useCallback((m: ViewMode) => {
    if (m === "cards") {
      // Open the card the reader had scrolled to.
      // Only the deck's own cards (they carry data-index); other parts of the
      // page may also use data-card.
      const sections = document.querySelectorAll<HTMLElement>("section[data-card][data-index]");
      let current = 0;
      sections.forEach((s) => {
        const i = Number(s.dataset.index);
        if (Number.isInteger(i) && s.getBoundingClientRect().top <= 120) current = i;
      });
      setIndex(Math.max(0, Math.min(last, current)));
    }
    moved.current = true;
    saveView(m);
  }, [last]);

  // After a change of card or mode: start at the top of the card (or at the
  // heading a contents link pointed to) and move focus there for screen
  // readers. Skipped on first load.
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    const section = document.querySelector<HTMLElement>(
      `section[data-index="${index}"]`,
    );
    const target = anchor.current ? document.getElementById(anchor.current) : null;
    anchor.current = null;
    if (target) {
      target.scrollIntoView({ block: "start", behavior: "instant" });
    } else if (mode === "cards") {
      window.scrollTo({ top: 0, behavior: "instant" });
    } else {
      section?.scrollIntoView({ block: "start", behavior: "instant" });
    }
    section?.focus({ preventScroll: true });
  }, [index, mode]);

  // Links to a heading (the contents menu, deep links) open its card first.
  useEffect(() => {
    if (mode !== "cards") return;
    const cardOf = (id: string) => {
      const n = /^card-(\d+)$/.exec(id);
      if (n) return Number(n[1]) - 1 < cards.length ? Number(n[1]) - 1 : -1;
      const el = document.getElementById(id);
      const section = el?.closest<HTMLElement>("section[data-card]");
      return section ? Number(section.dataset.index) : -1;
    };
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.("a[href^='#']");
      if (!link || e.defaultPrevented) return;
      const id = decodeURIComponent(link.getAttribute("href")!.slice(1));
      const i = cardOf(id);
      if (i < 0) return;
      e.preventDefault();
      history.replaceState(null, "", `#${id}`);
      anchor.current = id;
      moved.current = true;
      setIndex(i);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [mode, cards.length]);

  // Arrow keys move between cards, except in fields and sideways tables.
  useEffect(() => {
    if (mode !== "cards") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea, select, [contenteditable], [role='region']")) return;
      e.preventDefault();
      go(index + (e.key === "ArrowRight" ? 1 : -1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, index, go]);

  // A link to a heading on first load (e.g. /lessons/1#scope) opens its card.
  useEffect(() => {
    const id = decodeURIComponent(location.hash.slice(1));
    if (!id) return;
    // "#card-3" (a card without a heading, e.g. from a bookmark) or a heading id.
    const n = /^card-(\d+)$/.exec(id);
    const section = n
      ? document.querySelector<HTMLElement>(`section[data-index="${Number(n[1]) - 1}"]`)
      : document.getElementById(id)?.closest<HTMLElement>("section[data-card]");
    if (!section) return;
    anchor.current = n ? null : id;
    moved.current = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the URL once, after hydration
    setIndex(Number(section.dataset.index) || 0);
  }, []);

  // Reaching the last card counts as finishing the lesson (the install
  // invitation listens for this; see components/offline/install-invite.tsx).
  useEffect(() => {
    if (mode === "cards" && last > 0 && index === last) {
      window.dispatchEvent(new Event("studyhub:lesson-finished"));
    }
  }, [mode, index, last]);

  // Never point past the cards, whatever set the index.
  const safeIndex = Math.max(0, Math.min(last, index));
  const value = useMemo<Deck>(
    () => ({ cards, index: safeIndex, mode, overview, quiz, next, go, setMode }),
    [cards, safeIndex, mode, overview, quiz, next, go, setMode],
  );

  return <DeckContext value={value}>{children}</DeckContext>;
}

// ---- One card -------------------------------------------------------------

/** A card section; rendered by LessonMarkdown for each <section data-card>. */
export function LessonCard({
  type,
  index,
  children,
}: {
  type: CardType;
  index: number;
  children: React.ReactNode;
}) {
  const { cards, index: current, mode, overview, quiz } = useCardDeck();
  const active = index === current;
  const cardsMode = mode === "cards";
  const title = cards[index]?.title ?? "";
  const key = cards[index]?.key ?? `card-${index + 1}`;

  return (
    <section
      data-card={type}
      data-index={index}
      // An open checkpoint is a moment of focus: the "new version" notice
      // waits until the student moves on.
      data-hold-updates={cardsMode && active && type === "checkpoint" ? "" : undefined}
      hidden={cardsMode && !active}
      tabIndex={-1}
      aria-label={`Card ${index + 1} of ${cards.length}: ${title}`}
      className={cn(
        "scroll-mt-32 outline-none",
        cardsMode ? "animate-fade-in" : "[&+section]:mt-14",
      )}
    >
      {type === "overview" ? overview : null}
      {children}
      <CardTools cardKey={key} title={title} />
      {type === "summary" ? quiz : null}
      {type === "summary" && cardsMode ? <NextLessonCard /> : null}
    </section>
  );
}

function NextLessonCard() {
  const { next } = useCardDeck();
  const locked = useQuizPanelAttr("data-next-locked") === "true" && next.label === "Next lesson";
  if (locked) return <LockedNextCard title={next.title} />;
  return (
    <Link
      href={next.href}
      className="surface group mt-10 flex min-h-20 items-center gap-4 px-5 py-4 transition-transform duration-200 active:scale-[0.99]"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold tracking-[0.08em] text-primary uppercase">
          {next.label}
        </span>
        <span className="mt-0.5 block font-serif text-[1.0625rem] leading-snug font-semibold text-heading">
          {next.title}
        </span>
      </span>
      <ArrowRight
        aria-hidden
        className="size-5 shrink-0 text-primary transition-transform group-hover:translate-x-0.5"
      />
    </Link>
  );
}

// ---- Swipe area -------------------------------------------------------------

const SWIPE_MIN = 60;

/** Wraps the cards; a sideways swipe on a touch screen changes card. */
export function CardStage({ children }: { children: React.ReactNode }) {
  const { mode, index, go } = useCardDeck();
  const start = useRef<{ x: number; y: number } | null>(null);
  const cardsMode = mode === "cards";

  return (
    <div
      className={cn(cardsMode && "touch-pan-y")}
      onPointerDown={(e) => {
        if (!cardsMode || e.pointerType === "mouse") return;
        // Tables scroll sideways on their own.
        if ((e.target as Element).closest("[role='region']")) return;
        start.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerCancel={() => {
        start.current = null;
      }}
      onPointerUp={(e) => {
        const s = start.current;
        start.current = null;
        if (!s) return;
        const dx = e.clientX - s.x;
        const dy = e.clientY - s.y;
        if (Math.abs(dx) < SWIPE_MIN || Math.abs(dx) < Math.abs(dy) * 1.5) return;
        go(index + (dx < 0 ? 1 : -1));
      }}
    >
      {children}
    </div>
  );
}

/** Shows its children only in "Read as one page" mode. */
export function PageModeOnly({ children }: { children: React.ReactNode }) {
  return useCardDeck().mode === "page" ? children : null;
}

// ---- Progress dots, view switch and Back / Next -------------------------

/** One thin line under the top bar: how far through the cards you are. */
export function CardProgress({ className }: { className?: string }) {
  const { cards, index } = useCardDeck();
  const done = cards.length ? (index + 1) / cards.length : 0;
  return (
    <div
      role="progressbar"
      aria-label="Lesson progress"
      aria-valuemin={1}
      aria-valuemax={cards.length}
      aria-valuenow={index + 1}
      aria-valuetext={`Card ${index + 1} of ${cards.length}: ${cards[index]?.title ?? ""}`}
      className={cn("absolute inset-x-0 bottom-0 h-[3px]", className)}
    >
      <div
        className="h-full origin-left bg-primary transition-transform duration-300 ease-out"
        style={{ transform: `scaleX(${done})` }}
      />
    </div>
  );
}

/** The "Read as one page" switch (in the lesson's "Aa" menu). */
export function ViewSwitch() {
  const { mode, setMode } = useCardDeck();
  const on = mode === "page";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => setMode(on ? "cards" : "page")}
      className="flex min-h-11 w-full items-center gap-3 rounded-lg px-1 text-left text-sm font-medium transition-colors hover:text-primary"
    >
      <ScrollText aria-hidden className="size-4 text-muted-foreground" />
      <span className="flex-1">Read as one page</span>
      <span
        aria-hidden
        className={cn(
          "relative h-6 w-10 shrink-0 rounded-full border transition-colors duration-200",
          on ? "border-primary bg-primary" : "border-input bg-muted",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 left-0.5 size-[1.125rem] rounded-full bg-card shadow-sm transition-transform duration-200",
            on && "translate-x-4",
          )}
        />
      </span>
    </button>
  );
}

/** Statuses whose quiz the student should take before moving on. */
const QUIZ_TO_TAKE = new Set(["ready", "in_progress"]);

/**
 * An attribute of the lesson quiz panel (streamed in on the summary card),
 * or null until it arrives. Watches for the panel, since it comes after the
 * deck has rendered.
 */
export function useQuizPanelAttr(attr: string, active = true): string | null {
  const [value, setValue] = useState<string | null>(null);
  useEffect(() => {
    if (!active) return;
    const read = () => {
      const v = document.getElementById("lesson-quiz")?.getAttribute(attr) ?? null;
      setValue(v);
      return v !== null;
    };
    if (read()) return;
    const observer = new MutationObserver(() => {
      if (read()) observer.disconnect();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [attr, active]);
  return active ? value : null;
}

/** True while the lesson quiz is still to be passed. */
function useQuizToTake(active: boolean): boolean {
  const status = useQuizPanelAttr("data-quiz-status", active);
  return status ? QUIZ_TO_TAKE.has(status) : false;
}

/**
 * Back / Next under the card. On the last card, Next goes to the lesson
 * quiz while it is still to be passed, and otherwise opens the next lesson.
 */
export function CardNav() {
  const { cards, index, mode, next, go } = useCardDeck();
  const last = index === cards.length - 1;
  const quizToTake = useQuizToTake(mode === "cards" && last);
  const nextLocked =
    useQuizPanelAttr("data-next-locked", mode === "cards" && last) === "true" && next.label === "Next lesson";
  if (mode !== "cards") return null;
  const first = index === 0;

  return (
    <nav
      aria-label="Cards"
      // Keeps notices (e.g. "new version available") above this bar.
      data-bottom-bar=""
      className="sticky bottom-0 z-20 -mx-4 mt-10 border-t border-border/70 bg-background px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:-mx-6 sm:px-6 lg:mx-0 lg:rounded-t-xl lg:border-x lg:px-4"
    >
      <div className="flex items-center gap-3">
        <Button
          variant="outline"
          size="lg"
          disabled={first}
          onClick={() => go(index - 1)}
          className="min-w-28"
        >
          <ArrowLeft aria-hidden />
          Back
        </Button>
        <span className="min-w-0 flex-1 truncate text-center text-sm text-muted-foreground">
          <span className="sr-only">Card </span>
          {index + 1} of {cards.length}
        </span>
        {last && (quizToTake || nextLocked) ? (
          <Button
            size="lg"
            className="min-w-28"
            onClick={() => {
              const panel = document.getElementById("lesson-quiz");
              panel?.scrollIntoView({ behavior: "smooth", block: "start" });
              panel?.querySelector<HTMLElement>("a, button")?.focus({ preventScroll: true });
            }}
          >
            Quiz
            <ArrowDown aria-hidden />
          </Button>
        ) : last ? (
          <Button asChild size="lg" className="min-w-28">
            <Link href={next.href}>
              {next.label}
              <ArrowRight aria-hidden />
            </Link>
          </Button>
        ) : (
          <Button size="lg" onClick={() => go(index + 1)} className="min-w-28">
            Next
            <ArrowRight aria-hidden />
          </Button>
        )}
      </div>
    </nav>
  );
}

/** The next lesson while it is still closed: no link, and how to open it. */
export function LockedNextCard({ title }: { title: string }) {
  return (
    <div className="mt-10 flex min-h-20 items-center gap-4 rounded-xl border border-dashed border-border px-5 py-4 text-muted-foreground">
      <Lock aria-hidden className="size-5 shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold tracking-[0.08em] uppercase">Next lesson · locked</span>
        <span className="mt-0.5 block font-serif text-[1.0625rem] leading-snug font-semibold">{title}</span>
        <span className="mt-1 block text-sm">Pass this lesson&apos;s quiz to open it.</span>
      </span>
    </div>
  );
}

/** Wraps the page-mode "Next lesson" link: shown locked until the next lesson opens. */
export function NextLessonGuard({ title, children }: { title: string; children: React.ReactNode }) {
  const locked = useQuizPanelAttr("data-next-locked") === "true";
  return locked ? <LockedNextCard title={title} /> : children;
}
