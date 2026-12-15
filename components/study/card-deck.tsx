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
 *   book           — real pages: the lesson flows into fixed pages that fit
 *                    the screen (CSS columns), turned with Back / Next or a
 *                    swipe; no scrolling up and down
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

/** Book mode's pages, measured by <BookPages> after layout. */
export type BookLayout = {
  pages: number;
  /** The first page of each card. */
  starts: number[];
  /** The page an element of the lesson is on. */
  pageOf: (el: Element) => number;
};

type Deck = {
  cards: CardMeta[];
  index: number;
  /** Book mode: the page shown (0-based) and how many there are. */
  page: number;
  pages: number;
  /** Book mode: turn one page forward (1) or back (-1). */
  turn: (delta: number) => void;
  /** Book mode: open the page holding this element. */
  showInBook: (el: Element) => void;
  setBookLayout: (layout: BookLayout) => void;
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
  const modeRef = useRef(mode);
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);
  // Book mode.
  const [page, setPage] = useState(0);
  const [pages, setPages] = useState(1);
  const book = useRef<BookLayout>({ pages: 1, starts: [], pageOf: () => 0 });
  const cardOfPage = useCallback((p: number) => {
    let i = 0;
    book.current.starts.forEach((start, n) => {
      if (start <= p) i = n;
    });
    return i;
  }, []);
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
      if (modeRef.current === "book") setPage(book.current.starts[target] ?? 0);
    },
    [last],
  );

  const turn = useCallback(
    (delta: number) => {
      setPage((p) => {
        const next = Math.max(0, Math.min(book.current.pages - 1, p + delta));
        setIndex(cardOfPage(next));
        return next;
      });
      tracking.current = true;
      setOffer(null);
    },
    [cardOfPage],
  );

  const showInBook = useCallback(
    (el: Element) => {
      const p = Math.max(0, Math.min(book.current.pages - 1, book.current.pageOf(el)));
      setPage(p);
      setIndex(cardOfPage(p));
    },
    [cardOfPage],
  );

  const setBookLayout = useCallback(
    (layout: BookLayout) => {
      const first = book.current.starts.length === 0;
      book.current = layout;
      setPages(layout.pages);
      setPage((p) => {
        // First layout: open the current card's first page.
        if (first) return layout.starts[index] ?? 0;
        return Math.min(p, layout.pages - 1);
      });
    },
    [index],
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
    // Book pages are measured afresh each time Book mode opens.
    if (m === "book") book.current = { pages: 1, starts: [], pageOf: () => 0 };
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
      if (mode === "book") {
        const el = document.getElementById(id);
        if (el) showInBook(el);
        else go(i);
        return;
      }
      anchor.current = id;
      moved.current = true;
      setIndex(i);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [mode, cards.length, showInBook, go]);

  // Arrow keys move between cards, except in fields and sideways tables.
  useEffect(() => {
    if (!isPaged(mode)) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea, select, [contenteditable], [role='region']")) return;
      e.preventDefault();
      const delta = e.key === "ArrowRight" ? 1 : -1;
      if (mode === "book") turn(delta);
      else go(index + delta);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, index, go, turn]);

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
    savePlace({ i: index, y: mode === "book" ? page : 0, mode });
  }, [mode, index, page]);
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
    if (mode === "book" && offer.mode === "book") {
      // Back to the very page (or the last one, if the text size changed).
      const p = Math.min(book.current.pages - 1, offer.y);
      setPage(p);
      setIndex(cardOfPage(p));
    } else if (isPaged(mode)) {
      go(offer.i);
    } else if (offer.mode === "page" && offer.y > 0) {
      window.scrollTo({ top: offer.y, behavior: "instant" });
    } else {
      document.querySelector<HTMLElement>(`section[data-index="${offer.i}"]`)?.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }, [offer, mode, go, cardOfPage]);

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
    () => ({ cards, index: safeIndex, page, pages, turn, showInBook, setBookLayout, mode, overview, quiz, endOfLesson, next, go, setMode }),
    [cards, safeIndex, page, pages, turn, showInBook, setBookLayout, mode, overview, quiz, endOfLesson, next, go, setMode],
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
      hidden={mode === "cards" && !active}
      tabIndex={-1}
      aria-label={`Card ${index + 1} of ${cards.length}: ${title}`}
      className={cn(
        "scroll-mt-32 outline-none",
        mode === "cards" ? "animate-fade-in" : mode === "page" ? "[&+section]:mt-14" : "",
      )}
    >
      {type === "overview" ? <div data-no-annotate="">{overview}</div> : null}
      {children}
      {/* Highlights and term taps only look at the lesson text, not the tools below it. */}
      <div data-no-annotate="">
        {type === "summary" ? endOfLesson : null}
        {/* In Book mode the tools sit in the Back / Next bar instead, so they
            never take a page of their own. */}
        {mode === "book" ? null : <CardTools cardKey={key} title={title} />}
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
  const { mode, index, go, turn } = useCardDeck();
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
        if (mode === "book") turn(dx < 0 ? 1 : -1);
        else go(index + (dx < 0 ? 1 : -1));
      }}
    >
      {mode === "book" ? (
        <BookPages>{children}</BookPages>
      ) : (
        children
      )}
    </div>
  );
}

/**
 * Book mode: the page number in the Back / Next bar opens a "Contents" list
 * of every part of the lesson, above the bar.
 */
function BookContents() {
  const { cards, index, page, pages, go } = useCardDeck();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((o) => !o)}
        className="mx-auto flex min-h-11 items-center gap-1.5 rounded-full px-2.5 text-sm whitespace-nowrap text-muted-foreground tabular-nums transition-colors hover:bg-muted hover:text-foreground"
      >
        <ListOrdered aria-hidden className="size-4" />
        <span className="sr-only">Contents, page </span>
        {page + 1} of {pages}
      </button>
      {open ? (
        <nav
          aria-label="Book contents"
          className="surface absolute inset-x-0 bottom-full z-30 mb-2 max-h-[60dvh] overflow-y-auto p-2 shadow-lift"
        >
          <ol className="space-y-0.5">
            {cards.map((c, i) => (
              <li key={c.key}>
                <button
                  type="button"
                  aria-current={i === index ? "page" : undefined}
                  onClick={() => {
                    go(i);
                    setOpen(false);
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
        </nav>
      ) : null}
    </>
  );
}

const BOOK_GAP = 48;

/**
 * Book mode's pages: the lesson flows into CSS columns exactly one page wide
 * and as tall as the screen allows (above the Back / Next bar), and Back /
 * Next slide the row of pages sideways. Nothing scrolls up and down. The
 * layout is measured again when the window, the text size or the content
 * (an answered checkpoint) changes.
 */
function BookPages({ children }: { children: React.ReactNode }) {
  const { page, setBookLayout } = useCardDeck();
  const viewport = useRef<HTMLDivElement>(null);
  const flow = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);

  useEffect(() => {
    const vp = viewport.current;
    const fl = flow.current;
    if (!vp || !fl) return;
    let frame = 0;
    const layout = () => {
      const nav = document.querySelector<HTMLElement>("nav[data-card-nav]");
      const navSpace = nav ? nav.offsetHeight + parseFloat(getComputedStyle(nav).marginTop || "0") : 96;
      const top = vp.getBoundingClientRect().top + window.scrollY;
      let height = Math.max(220, Math.floor(window.innerHeight - top - navSpace - 8));
      const width = vp.clientWidth;
      const setHeight = (h: number) => {
        vp.style.height = `${h}px`;
        fl.style.height = `${h}px`;
      };
      setHeight(height);
      // Then fit exactly: take back any overflow below the Back / Next bar,
      // and use any space left above it (the spacer before the bar).
      const spacer = nav?.previousElementSibling as HTMLElement | null;
      const slack = spacer && !spacer.childElementCount ? spacer.offsetHeight : 0;
      const overflow = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      if (overflow || slack > 1) {
        height = Math.max(220, height - overflow + slack);
        setHeight(height);
      }
      fl.style.columnWidth = `${width}px`;
      fl.style.columnGap = `${BOOK_GAP}px`;
      const unit = width + BOOK_GAP;
      const origin = fl.getBoundingClientRect().left;
      const pageAt = (left: number) => Math.max(0, Math.floor((left - origin + 1) / unit));
      const pageOf = (el: Element) => {
        const box = el.getClientRects()[0] ?? el.getBoundingClientRect();
        return pageAt(box.left);
      };
      const sections = [...fl.querySelectorAll<HTMLElement>("section[data-card][data-index]")];
      let right = origin + width;
      for (const sec of sections) {
        for (const box of sec.getClientRects()) right = Math.max(right, box.right);
      }
      const pages = Math.max(1, Math.round((right - origin + BOOK_GAP) / unit));
      setStep(unit);
      setBookLayout({ pages, starts: sections.map((sec) => pageOf(sec)), pageOf });
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(layout);
    };
    schedule();
    window.addEventListener("resize", schedule);
    window.visualViewport?.addEventListener("resize", schedule);
    // Text size changes, answered checkpoints, the quiz panel streaming in.
    const mutations = new MutationObserver(schedule);
    mutations.observe(fl, { childList: true, subtree: true, characterData: true });
    mutations.observe(document.documentElement, { attributes: true, attributeFilter: ["data-text-size", "data-lesson-size"] });
    const resize = new ResizeObserver(schedule);
    resize.observe(vp);
    // Anything above the pages changing size (the reading tip closing).
    const article = vp.closest("article");
    if (article) resize.observe(article);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", schedule);
      window.visualViewport?.removeEventListener("resize", schedule);
      mutations.disconnect();
      resize.disconnect();
    };
  }, [setBookLayout]);

  return (
    <div ref={viewport} className="book-viewport relative overflow-clip">
      <div
        ref={flow}
        className="book-flow transition-transform duration-300 ease-out"
        style={{ transform: `translateX(${-page * step}px)` }}
      >
        {children}
      </div>
    </div>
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
  const { cards, index, mode, page, pages } = useCardDeck();
  const done = mode === "book" ? (page + 1) / Math.max(1, pages) : cards.length ? (index + 1) / cards.length : 0;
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
  { mode: "book", label: "Book", detail: "Real pages that fit the screen; turn with Next or a swipe", icon: <BookOpen aria-hidden className="size-4" /> },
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
  const { cards, index, mode, next, go, page, pages, turn, showInBook } = useCardDeck();
  const inBook = mode === "book";
  const last = inBook ? page >= pages - 1 : index === cards.length - 1;
  const paged = isPaged(mode);
  const quizToTake = useQuizToTake(paged && last);
  const nextLocked = useQuizPanelAttr("data-next-locked", paged && last) === "true" && next.label === "Next lesson";
  if (!paged) return null;
  const first = inBook ? page === 0 : index === 0;

  return (
    <nav
      aria-label="Cards"
      // Keeps notices (e.g. "new version available") above this bar.
      data-bottom-bar=""
      data-card-nav=""
      className={cn(
        "sticky bottom-0 z-20 -mx-4 border-t border-border/70 bg-background px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:-mx-6 sm:px-6 lg:mx-0 lg:rounded-t-xl lg:border-x lg:px-4",
        inBook ? "mt-3" : "mt-10",
      )}
    >
      <CardProgress />
      {inBook && cards[index] ? (
        <div className="-mt-1 mb-1.5">
          <CardTools compact cardKey={cards[index].key} title={cards[index].title} />
        </div>
      ) : null}
      <div className="flex items-center gap-3">
        <Button
          variant="outline"
          size="lg"
          disabled={first}
          onClick={() => (inBook ? turn(-1) : go(index - 1))}
          className={inBook ? "min-w-24 px-4" : "min-w-28"}
        >
          <ArrowLeft aria-hidden />
          Back
        </Button>
        {inBook ? (
          <span className="min-w-0 flex-1 text-center">
            <BookContents />
          </span>
        ) : (
          <span className="min-w-0 flex-1 truncate text-center text-sm text-muted-foreground">
            <span className="sr-only">Card </span>
            {index + 1} of {cards.length}
          </span>
        )}
        {last && (quizToTake || nextLocked) ? (
          <Button
            size="lg"
            className={inBook ? "min-w-24 px-4" : "min-w-28"}
            onClick={() => {
              const panel = document.getElementById("lesson-quiz");
              if (panel && inBook) showInBook(panel);
              else panel?.scrollIntoView({ behavior: "smooth", block: "start" });
              panel?.querySelector<HTMLElement>("a, button")?.focus({ preventScroll: true });
            }}
          >
            Quiz
            <ArrowDown aria-hidden />
          </Button>
        ) : last ? (
          <Button asChild size="lg" className={inBook ? "min-w-24 px-4" : "min-w-28"}>
            <Link href={next.href}>
              {next.label}
              <ArrowRight aria-hidden />
            </Link>
          </Button>
        ) : (
          <Button size="lg" onClick={() => (inBook ? turn(1) : go(index + 1))} className={inBook ? "min-w-24 px-4" : "min-w-28"}>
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
