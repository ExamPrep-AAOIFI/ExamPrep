"use client";

import { ArrowDown, ArrowLeft, ArrowRight, BookOpen, GalleryHorizontal, History, ListOrdered, Lock, RotateCcw, ScrollText } from "lucide-react";
import Link from "next/link";
import { createPortal } from "react-dom";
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
 * this file decides which card is shown. Three reading modes, chosen in the
 * "Aa" menu and remembered per device:
 *   cards (Slides) — one card at a time, swipe or Back / Next
 *   book           — one page at a time with contents and page numbers
 *   page (Scroll)  — the whole lesson on one page
 * In every mode the place is saved as the student reads; reopening the
 * lesson asks "Continue where you left off" or "Start over".
 */

export type ViewMode = "cards" | "book" | "page";

/** localStorage: the last lesson opened on this device ({ path, title }). */
export const LAST_LESSON_KEY = "studyhub:last-lesson";

/** One card at a time (Slides and Book). */
export const isPaged = (mode: ViewMode) => mode !== "page";
export type NextLink = { href: string; label: string; title: string };

// ---- "Read as one page", remembered per device -------------------------

const VIEW_KEY = "studyhub:lesson-view";
const VIEW_EVENT = "studyhub:lesson-view";

function readView(): ViewMode {
  try {
    const v = localStorage.getItem(VIEW_KEY);
    return v === "page" || v === "book" ? v : "cards";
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

// ---- Where the reader left off (every mode) ---------------------------

type Place = { i: number; y: number; mode: ViewMode };

const placeKey = () => `studyhub:resume:${location.pathname}`;

function readPlace(): Place | null {
  try {
    const v = JSON.parse(localStorage.getItem(placeKey()) ?? "null") as Partial<Place> | null;
    if (!v || !Number.isInteger(v.i) || (v.i ?? 0) < 0) return null;
    return { i: v.i!, y: Number(v.y) || 0, mode: v.mode === "page" || v.mode === "book" ? v.mode : "cards" };
  } catch {
    return null;
  }
}

function savePlace(place: Place) {
  try {
    localStorage.setItem(placeKey(), JSON.stringify({ ...place, y: Math.round(place.y) }));
  } catch {
    // Storage blocked: nothing to remember.
  }
}

function clearPlace() {
  try {
    localStorage.removeItem(placeKey());
  } catch {
    // Nothing to clear.
  }
}

/** The card nearest the top of the screen (Scroll mode). */
function cardAtTop(): number {
  let current = 0;
  document.querySelectorAll<HTMLElement>("section[data-card][data-index]").forEach((s) => {
    const i = Number(s.dataset.index);
    if (Number.isInteger(i) && s.getBoundingClientRect().top <= 140) current = i;
  });
  return current;
}

// ---- Context ------------------------------------------------------------

type Deck = {
  cards: CardMeta[];
  index: number;
  mode: ViewMode;
  overview: React.ReactNode;
  quiz: React.ReactNode;
  endOfLesson: React.ReactNode;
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
  endOfLesson = null,
  next,
  children,
}: {
  cards: CardMeta[];
  overview: React.ReactNode;
  /** The lesson quiz panel, shown at the end of the summary card. */
  quiz?: React.ReactNode;
  /** Shown at the end of the summary card, before the tools (new terms). */
  endOfLesson?: React.ReactNode;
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

  // Remembered for Home's "Continue reading" (normal mode), on this device.
  useEffect(() => {
    try {
      const title = document.title.replace(/\s*·\s*StudyHub$/, "");
      localStorage.setItem(LAST_LESSON_KEY, JSON.stringify({ path: location.pathname, title }));
    } catch {
      // Storage blocked: Home offers the first lesson instead.
    }
  }, []);

  const [offer, setOffer] = useState<Place | null>(null);
  const tracking = useRef(false);

  const go = useCallback(
    (i: number) => {
      const target = Math.max(0, Math.min(last, i));
      moved.current = true;
      // Moving on before answering "Continue?" counts as starting from here.
      tracking.current = true;
      setOffer(null);
      setIndex(target);
    },
    [last],
  );

  const setMode = useCallback((m: ViewMode) => {
    if (isPaged(m) && !isPaged(readView())) {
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
    } else if (isPaged(mode)) {
      window.scrollTo({ top: 0, behavior: "instant" });
    } else {
      section?.scrollIntoView({ block: "start", behavior: "instant" });
    }
    section?.focus({ preventScroll: true });
  }, [index, mode]);

  // Links to a heading (the contents menu, deep links) open its card first.
  useEffect(() => {
    if (!isPaged(mode)) return;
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
    if (!isPaged(mode)) return;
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

  // Where the reader left off: offered once when the lesson opens (unless a
  // link chose a place), then kept up to date while reading.
  useEffect(() => {
    const saved = location.hash ? null : readPlace();
    // A place worth offering: past the first card, or well down the page.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads storage once, after hydration
    if (saved && saved.i <= last && (saved.i > 0 || saved.y > 600)) setOffer(saved);
    else tracking.current = true;
  }, [last]);
  useEffect(() => {
    if (!tracking.current || !isPaged(mode)) return;
    savePlace({ i: index, y: 0, mode });
  }, [mode, index]);
  useEffect(() => {
    if (mode !== "page") return;
    let timer = 0;
    const onScroll = () => {
      if (!tracking.current) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => savePlace({ i: cardAtTop(), y: window.scrollY, mode: "page" }), 300);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
    };
  }, [mode]);

  const resume = useCallback(() => {
    if (!offer) return;
    tracking.current = true;
    setOffer(null);
    if (isPaged(mode)) {
      go(offer.i);
    } else if (offer.mode === "page" && offer.y > 0) {
      window.scrollTo({ top: offer.y, behavior: "instant" });
    } else {
      document.querySelector<HTMLElement>(`section[data-index="${offer.i}"]`)?.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }, [offer, mode, go]);

  const startOver = useCallback(() => {
    clearPlace();
    tracking.current = true;
    setOffer(null);
    if (isPaged(mode)) go(0);
    else window.scrollTo({ top: 0, behavior: "instant" });
  }, [mode, go]);

  // Reaching the last card counts as finishing the lesson (the install
  // invitation listens for this; see components/offline/install-invite.tsx).
  useEffect(() => {
    if (isPaged(mode) && last > 0 && index === last) {
      window.dispatchEvent(new Event("studyhub:lesson-finished"));
    }
  }, [mode, index, last]);

  // Never point past the cards, whatever set the index.
  const safeIndex = Math.max(0, Math.min(last, index));
  const value = useMemo<Deck>(
    () => ({ cards, index: safeIndex, mode, overview, quiz, endOfLesson, next, go, setMode }),
    [cards, safeIndex, mode, overview, quiz, endOfLesson, next, go, setMode],
  );

  return (
    <DeckContext value={value}>
      {children}
      {offer ? (
        <ResumePrompt
          card={offer.i + 1}
          total={cards.length}
          title={cards[offer.i]?.title ?? ""}
          onResume={resume}
          onStartOver={startOver}
        />
      ) : null}
    </DeckContext>
  );
}

/** "Continue where you left off" or "Start over", when a lesson reopens. */
function ResumePrompt({
  card,
  total,
  title,
  onResume,
  onStartOver,
}: {
  card: number;
  total: number;
  title: string;
  onResume: () => void;
  onStartOver: () => void;
}) {
  if (typeof document === "undefined") return null;
  return createPortal(
    <div
      role="dialog"
      aria-label="Continue where you left off"
      data-hold-updates=""
      className="fixed inset-x-3 z-40 mx-auto max-w-md animate-fade-in rounded-xl border border-border bg-card p-4 shadow-soft sm:inset-x-auto sm:left-1/2 sm:w-[28rem] sm:-translate-x-1/2"
      style={{ bottom: "calc(var(--bottom-bar-height, 0px) + 1rem)" }}
    >
      <p className="flex items-center gap-2 font-medium text-heading">
        <History aria-hidden className="size-5 text-primary" />
        Continue where you left off?
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        Card {card} of {total}
        {title ? `: ${title}` : ""}
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button type="button" variant="outline" onClick={onStartOver}>
          <RotateCcw aria-hidden />
          Start over
        </Button>
        <Button type="button" onClick={onResume}>
          Continue
        </Button>
      </div>
    </div>,
    document.body,
  );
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
  const { cards, index: current, mode, overview, quiz, endOfLesson } = useCardDeck();
  const active = index === current;
  const cardsMode = isPaged(mode);
  const title = cards[index]?.title ?? "";
  const key = cards[index]?.key ?? `card-${index + 1}`;

  return (
    <section
      data-card={type}
      data-index={index}
      data-key={key}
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
      {type === "overview" ? <div data-no-annotate="">{overview}</div> : null}
      {children}
      {/* Highlights and term taps only look at the lesson text, not the tools below it. */}
      <div data-no-annotate="">
        {type === "summary" ? endOfLesson : null}
        <CardTools cardKey={key} title={title} />
        {type === "summary" ? quiz : null}
        {type === "summary" && cardsMode ? <NextLessonCard /> : null}
      </div>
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
  const cardsMode = isPaged(mode);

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
      {mode === "book" ? <BookContents /> : null}
      {children}
    </div>
  );
}

/**
 * Book mode's header: the page number and a "Contents" list of every page.
 */
function BookContents() {
  const { cards, index, go } = useCardDeck();
  const [open, setOpen] = useState(false);
  const list = (onPick?: () => void) => (
    <ol className="space-y-0.5">
      {cards.map((c, i) => (
        <li key={c.key}>
          <button
            type="button"
            aria-current={i === index ? "page" : undefined}
            onClick={() => {
              go(i);
              onPick?.();
            }}
            className={cn(
              "flex min-h-11 w-full items-baseline gap-2 rounded-md px-2 py-1.5 text-left text-sm leading-snug transition-colors",
              i === index ? "bg-primary/10 font-semibold text-primary" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <span className="w-5 shrink-0 text-right tabular-nums">{i + 1}</span>
            <span className="min-w-0 flex-1">{c.title}</span>
          </button>
        </li>
      ))}
    </ol>
  );
  return (
    <>
      <div className="mb-6 flex items-center justify-between gap-3 border-b border-border/70 pb-3">
        <span className="text-sm text-muted-foreground">
          Page {index + 1} of {cards.length}
        </span>
        <Button type="button" variant="outline" size="sm" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <ListOrdered aria-hidden />
          Contents
        </Button>
      </div>
      {open ? (
        <nav aria-label="Book contents" className="surface mb-6 p-2">
          {list(() => setOpen(false))}
        </nav>
      ) : null}
    </>
  );
}

/** Shows its children only in "Read as one page" mode. */
export function PageModeOnly({ children }: { children: React.ReactNode }) {
  return useCardDeck().mode === "page" ? children : null;
}

// ---- Progress dots, view switch and Back / Next -------------------------

/**
 * One thin line along the top edge of the Back / Next bar: how far through
 * the cards you are. (Kept away from the tab underline in the top bar, so
 * the two never stack.)
 */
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
      className={cn("absolute inset-x-0 -top-px h-[3px] overflow-hidden lg:rounded-t-xl", className)}
    >
      <div
        className="h-full origin-left bg-primary transition-transform duration-300 ease-out"
        style={{ transform: `scaleX(${done})` }}
      />
    </div>
  );
}

const MODES: { mode: ViewMode; label: string; detail: string; icon: React.ReactNode }[] = [
  { mode: "cards", label: "Slides", detail: "One idea per card", icon: <GalleryHorizontal aria-hidden className="size-4" /> },
  { mode: "book", label: "Book", detail: "Pages with contents; reopens where you left off", icon: <BookOpen aria-hidden className="size-4" /> },
  { mode: "page", label: "Scroll", detail: "The whole lesson on one page", icon: <ScrollText aria-hidden className="size-4" /> },
];

/** The reading mode picker (in the lesson's "Aa" menu). */
export function ViewSwitch() {
  const { mode, setMode } = useCardDeck();
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">Reading mode</legend>
      <div className="grid gap-1.5" role="radiogroup" aria-label="Reading mode">
        {MODES.map((m) => (
          <button
            key={m.mode}
            type="button"
            role="radio"
            aria-checked={mode === m.mode}
            onClick={() => setMode(m.mode)}
            className={cn(
              "flex min-h-11 w-full items-center gap-3 rounded-lg border px-3 py-2 text-left transition-colors",
              mode === m.mode ? "border-primary bg-primary/5" : "border-border hover:border-primary/40",
            )}
          >
            <span className={cn(mode === m.mode ? "text-primary" : "text-muted-foreground")}>{m.icon}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">{m.label}</span>
              <span className="block text-xs text-muted-foreground">{m.detail}</span>
            </span>
          </button>
        ))}
      </div>
    </fieldset>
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
  const paged = isPaged(mode);
  const quizToTake = useQuizToTake(paged && last);
  const nextLocked = useQuizPanelAttr("data-next-locked", paged && last) === "true" && next.label === "Next lesson";
  if (!paged) return null;
  const first = index === 0;

  return (
    <nav
      aria-label="Cards"
      // Keeps notices (e.g. "new version available") above this bar.
      data-bottom-bar=""
      className="sticky bottom-0 z-20 -mx-4 mt-10 border-t border-border/70 bg-background px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:-mx-6 sm:px-6 lg:mx-0 lg:rounded-t-xl lg:border-x lg:px-4"
    >
      <CardProgress />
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
          <span className="sr-only">{mode === "book" ? "Page " : "Card "}</span>
          {mode === "book" ? "Page " : ""}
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
