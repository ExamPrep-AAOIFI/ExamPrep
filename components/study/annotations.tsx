"use client";

import { ArrowRight, BookA, Check, Clock, Highlighter, LogIn, MessageSquareQuote, Scale, Trash2, X } from "lucide-react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import type { ClauseRefData, RefStandard } from "@/lib/content/clause-refs";
import { routes } from "@/lib/content/routes";
import { OPEN_TERM_EVENT, type OpenTermDetail } from "./new-terms";
import { cn } from "@/lib/utils";

/*
 * Highlights (three colours, saved to the account) and tap-a-term, for the
 * lesson text. Both are drawn with the CSS Custom Highlight API, so the
 * server-rendered lesson is never changed: we only keep Ranges over its text
 * (styles: ::highlight(sh-…) in app/globals.css). Browsers without it still
 * get term taps through the underline-free fallback (tap the word).
 */

export type AnnotationTerm = {
  /** A standard's term, or a real-world expression (content/expressions.yaml). */
  kind: "term" | "expression";
  /** Where it is filed for "Understood": the slug of the terms.yaml that holds it, or "words". */
  home: string;
  id: string;
  term: string;
  arabic?: string;
  meaning: string;
  example?: string;
  clauses: string[];
  /** Words that count as this term in the text. */
  surfaces: string[];
};

type Color = "gold" | "green" | "blue";
type Highlight = { id: string; card_key: string; quote: string; prefix: string; color: Color };

const COLORS: { color: Color; label: string; swatch: string }[] = [
  { color: "gold", label: "Gold", swatch: "bg-gold/60" },
  { color: "green", label: "Green", swatch: "bg-valid/45" },
  { color: "blue", label: "Blue", swatch: "bg-info/40" },
];
const PREFIX_LENGTH = 40;
const QUOTE_MAX = 600;

// ---- Text index over one card -------------------------------------------------

type TextIndex = { text: string; folded: string; map: number[]; nodes: { node: Text; start: number }[] };

const SKIP = "button, input, textarea, select, script, style, [data-no-annotate], [aria-hidden='true'], .sr-only";

/** The card's lesson text, with a diacritic-free lower-case copy for matching. */
function indexOf(section: Element): TextIndex {
  const walker = document.createTreeWalker(section, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement?.closest(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  const nodes: TextIndex["nodes"] = [];
  let text = "";
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    nodes.push({ node: n as Text, start: text.length });
    text += (n as Text).data;
  }
  let folded = "";
  const map: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const f = text[i].normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
    for (const ch of f) {
      folded += ch;
      map.push(i);
    }
  }
  return { text, folded, map, nodes };
}

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

function rangeFor(index: TextIndex, start: number, end: number): Range | null {
  // A start sits in the node it begins; an end in the node it finishes.
  const startNode = index.nodes.find((n) => start >= n.start && start < n.start + n.node.data.length);
  const endNode = index.nodes.find((n) => end > n.start && end <= n.start + n.node.data.length);
  if (!startNode || !endNode) return null;
  const range = document.createRange();
  range.setStart(startNode.node, start - startNode.start);
  range.setEnd(endNode.node, end - endNode.start);
  return range;
}

/** Offset in index.text of `start..end` in a Range that lies inside the card. */
function offsetsOf(index: TextIndex, range: Range): { start: number; end: number } | null {
  const find = (node: Node, offset: number) => {
    const hit = index.nodes.find((n) => n.node === node);
    if (hit) return hit.start + offset;
    // The boundary is an element: use the first text node at or after it.
    const el = node.childNodes[offset] ?? node;
    const next = index.nodes.find((n) => el.contains(n.node) || (el.compareDocumentPosition(n.node) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0);
    return next ? next.start : null;
  };
  const start = find(range.startContainer, range.startOffset);
  const end = find(range.endContainer, range.endOffset);
  return start === null || end === null || end <= start ? null : { start, end };
}

function locate(index: TextIndex, h: Highlight): { start: number; end: number } | null {
  const withPrefix = index.text.indexOf(h.prefix + h.quote);
  if (h.prefix && withPrefix >= 0) return { start: withPrefix + h.prefix.length, end: withPrefix + h.prefix.length + h.quote.length };
  const plain = index.text.indexOf(h.quote);
  return plain >= 0 ? { start: plain, end: plain + h.quote.length } : null;
}

const isWord = (ch: string | undefined) => !!ch && /[\p{L}\p{N}]/u.test(ch);

/** First whole-word match of any surface in the folded text, mapped back to the original. */
function findTerm(
  index: TextIndex,
  surfaces: string[],
  taken: { start: number; end: number }[],
): { start: number; end: number } | null {
  let best: { start: number; end: number } | null = null;
  for (const s of surfaces) {
    const needle = fold(s);
    if (needle.length < 3) continue;
    let from = 0;
    while (from <= index.folded.length) {
      const at = index.folded.indexOf(needle, from);
      if (at < 0) break;
      const start = index.map[at];
      const end = index.map[at + needle.length - 1] + 1;
      const free = !taken.some((x) => start < x.end && end > x.start);
      if (free && !isWord(index.folded[at - 1]) && !isWord(index.folded[at + needle.length])) {
        if (!best || start < best.start) best = { start, end };
        break;
      }
      from = at + 1;
    }
  }
  return best;
}

type CssHighlights = { set: (name: string, h: unknown) => void; delete: (name: string) => void };
function cssHighlights(): { registry: CssHighlights; make: (ranges: Range[]) => unknown } | null {
  const css = globalThis.CSS as unknown as { highlights?: CssHighlights } | undefined;
  const Ctor = (globalThis as unknown as { Highlight?: new (...r: Range[]) => unknown }).Highlight;
  if (!css?.highlights || !Ctor) return null;
  return { registry: css.highlights, make: (ranges) => new Ctor(...ranges) };
}

/** The Range under a tap, as a collapsed point. */
function pointAt(x: number, y: number): { node: Node; offset: number } | null {
  const d = document as Document & {
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
  };
  if (d.caretPositionFromPoint) {
    const p = d.caretPositionFromPoint(x, y);
    return p ? { node: p.offsetNode, offset: p.offset } : null;
  }
  const r = d.caretRangeFromPoint?.(x, y);
  return r ? { node: r.startContainer, offset: r.startOffset } : null;
}

// ---- Clause references ----------------------------------------------------------

type ClauseRef = { number: number; clause: string | null; text: string };

const CLAUSE = String.raw`\d+(?:\/\d+)+`;
const REF_RE = new RegExp(
  String.raw`\bSS\s?(\d{1,2})(?:,?\s+clauses?\s+(${CLAUSE}))?|\bclauses?\s+(${CLAUSE})|\((${CLAUSE}(?:\s*(?:,|to|and|–)\s*${CLAUSE})*)\)`,
  "g",
);

/** Every clause or standard reference in a card's text, with its offsets. */
function findRefs(text: string, current: number): { start: number; end: number; ref: ClauseRef }[] {
  const out: { start: number; end: number; ref: ClauseRef }[] = [];
  for (const m of text.matchAll(REF_RE)) {
    const at = m.index ?? 0;
    if (m[1]) {
      const number = Number(m[1]);
      if (number < 1 || number > 99) continue;
      out.push({ start: at, end: at + m[0].length, ref: { number, clause: m[2] ?? null, text: m[0] } });
    } else if (m[3]) {
      // "clause 2/3" right after "SS n, " was already taken by the first branch.
      out.push({ start: at, end: at + m[0].length, ref: { number: current, clause: m[3], text: m[0] } });
    } else if (m[4]) {
      // "(9/3)" after "Resolution No. 21" or a fatwa number is not a clause.
      if (/(No\.|Fatwa|Resolution|Seminar)[^()]{0,12}$/i.test(text.slice(Math.max(0, at - 30), at))) continue;
      for (const c of m[4].matchAll(new RegExp(CLAUSE, "g"))) {
        const start = at + 1 + (c.index ?? 0);
        out.push({ start, end: start + c[0].length, ref: { number: current, clause: c[0], text: c[0] } });
      }
    }
  }
  return out;
}

type RefTarget =
  | { kind: "coming"; standard: RefStandard | null; number: number }
  | { kind: "part"; standard: RefStandard; lesson: number; card: string | null; label: string | null; lessonTitle: string }
  | { kind: "standard"; standard: RefStandard };

/** Where a reference leads: the part that teaches it, the standard, or "coming soon". */
function resolveRef(ref: ClauseRef, data: ClauseRefData): RefTarget {
  const standard = data.standards.find((s) => s.number === ref.number) ?? null;
  if (!standard?.slug) return { kind: "coming", standard, number: ref.number };
  if (!ref.clause) return { kind: "standard", standard };
  const lessonTitle = (n: number) => standard.lessons[n - 1]?.title ?? `Lesson ${n}`;
  // The clause itself, then its first sub-clause, then the clause above it.
  const keys = Object.keys(standard.clauses);
  let hit = standard.clauses[ref.clause] ?? standard.clauses[keys.find((k) => k.startsWith(`${ref.clause}/`)) ?? ""];
  for (let c = ref.clause; !hit && c.includes("/"); ) {
    c = c.slice(0, c.lastIndexOf("/"));
    hit = standard.clauses[c];
  }
  if (hit) return { kind: "part", standard, lesson: hit.lesson, card: hit.card, label: hit.label, lessonTitle: lessonTitle(hit.lesson) };
  const covers = (c: string) => c === ref.clause || ref.clause!.startsWith(`${c}/`) || c.startsWith(`${ref.clause}/`);
  const n = standard.lessons.findIndex((l) => l.covers.some(covers)) + 1;
  if (n > 0) return { kind: "part", standard, lesson: n, card: null, label: null, lessonTitle: lessonTitle(n) };
  return { kind: "standard", standard };
}

// ---- Component --------------------------------------------------------------------

export function LessonAnnotations({
  standard,
  lesson,
  articleId,
  terms,
  refs,
}: {
  standard: string;
  lesson: number;
  articleId: string;
  terms: AnnotationTerm[];
  /** Clause references: what each one points to (omit to leave them plain). */
  refs?: ClauseRefData;
}) {
  const [userId, setUserId] = useState<string | null | undefined>(undefined);
  const [highlights, setHighlights] = useState<Highlight[]>([]);
  const [selection, setSelection] = useState<{ key: string; quote: string; prefix: string } | null>(null);
  const [openHighlight, setOpenHighlight] = useState<Highlight | null>(null);
  const [openTerm, setOpenTerm] = useState<AnnotationTerm | null>(null);
  const [openRef, setOpenRef] = useState<{ ref: ClauseRef; cardKey: string } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  // Words this student marked "Understood": no longer underlined.
  const [understood, setUnderstood] = useState<Set<string>>(() => new Set());
  const [saving, setSaving] = useState(false);
  // The word that was tapped: the box opens right next to it, not far away.
  const anchorRange = useRef<Range | null>(null);
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const refRanges = useRef<{ ref: ClauseRef; range: Range; cardKey: string }[]>([]);
  const ranges = useRef<{ highlights: { h: Highlight; range: Range }[]; terms: { t: AnnotationTerm; range: Range }[] }>({
    highlights: [],
    terms: [],
  });

  // Who is signed in, and their highlights for this lesson.
  useEffect(() => {
    if (!getSupabaseEnv()) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- not configured: signed out
      setUserId(null);
      return;
    }
    let cancelled = false;
    (async () => {
      const supabase = createClient();
      const { data } = await supabase.auth.getSession();
      const id = data.session?.user.id ?? null;
      if (cancelled) return;
      setUserId(id);
      if (!id) return;
      const { data: rows } = await supabase
        .from("lesson_highlights")
        .select("id, card_key, quote, prefix, color")
        .eq("standard", standard)
        .eq("lesson", lesson)
        .order("created_at");
      if (!cancelled) setHighlights((rows ?? []) as Highlight[]);
      const { data: words } = await supabase.from("understood_words").select("standard, item_id");
      if (!cancelled) setUnderstood(new Set((words ?? []).map((w) => `${w.standard}:${w.item_id}`)));
    })().catch(() => !cancelled && setUserId(null));
    return () => {
      cancelled = true;
    };
  }, [standard, lesson]);

  const sections = useCallback(
    () => [...document.querySelectorAll<HTMLElement>(`#${articleId} section[data-card][data-key]`)],
    [articleId],
  );

  // Work out the ranges and paint them.
  useEffect(() => {
    const css = cssHighlights();
    const longest = (x: AnnotationTerm) => Math.max(0, ...x.surfaces.map((s) => s.length));
    // Terms of the standards are always underlined; only expressions
    // (everyday and industry wording) can be switched off with "Understood".
    const open = terms.filter((t) => t.kind === "term" || !understood.has(`${t.home}:${t.id}`));
    // The standard's terms first, then expressions, each longest name first.
    const byLongest = [
      ...open.filter((t) => t.kind === "term").sort((a, b) => longest(b) - longest(a)),
      ...open.filter((t) => t.kind === "expression").sort((a, b) => longest(b) - longest(a)),
    ];
    const byColor: Record<Color, Range[]> = { gold: [], green: [], blue: [] };
    const termRanges: Range[] = [];
    const wordRanges: Range[] = [];
    const hl: { h: Highlight; range: Range }[] = [];
    const tr: { t: AnnotationTerm; range: Range }[] = [];
    const rr: { ref: ClauseRef; range: Range; cardKey: string }[] = [];
    const refList: Range[] = [];
    for (const section of sections()) {
      const index = indexOf(section);
      const key = section.dataset.key!;
      for (const h of highlights.filter((x) => x.card_key === key)) {
        const at = locate(index, h);
        const range = at ? rangeFor(index, at.start, at.end) : null;
        if (range) {
          hl.push({ h, range });
          byColor[h.color].push(range);
        }
      }
      // First mention of each term in each card; longer names first, so
      // "constructive possession" wins over "possession" inside it.
      const taken: { start: number; end: number }[] = [];
      // Clause references ("SS 1, clause 2/3", "(2/4/1)", "SS 8"): every one is tappable.
      if (refs) {
        for (const hit of findRefs(index.text, refs.current)) {
          const range = rangeFor(index, hit.start, hit.end);
          if (!range) continue;
          taken.push({ start: hit.start, end: hit.end });
          rr.push({ ref: hit.ref, range, cardKey: key });
          refList.push(range);
        }
      }
      for (const t of byLongest) {
        const at = findTerm(index, t.surfaces, taken);
        const range = at ? rangeFor(index, at.start, at.end) : null;
        if (at && range) {
          taken.push(at);
          tr.push({ t, range });
          (t.kind === "term" ? termRanges : wordRanges).push(range);
        }
      }
    }
    ranges.current = { highlights: hl, terms: tr };
    refRanges.current = rr;
    if (!css) return;
    css.registry.set("sh-ref", css.make(refList));
    for (const c of Object.keys(byColor) as Color[]) css.registry.set(`sh-${c}`, css.make(byColor[c]));
    css.registry.set("sh-term", css.make(termRanges));
    css.registry.set("sh-word", css.make(wordRanges));
    return () => {
      for (const c of Object.keys(byColor)) css.registry.delete(`sh-${c}`);
      css.registry.delete("sh-term");
      css.registry.delete("sh-word");
      css.registry.delete("sh-ref");
    };
  }, [highlights, terms, understood, sections, refs]);

  // A selection inside one card offers the colours.
  useEffect(() => {
    const onChange = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) return setSelection(null);
      const range = sel.getRangeAt(0);
      const start = (range.startContainer.nodeType === 1 ? (range.startContainer as Element) : range.startContainer.parentElement)?.closest("section[data-card][data-key]");
      const end = (range.endContainer.nodeType === 1 ? (range.endContainer as Element) : range.endContainer.parentElement)?.closest("section[data-card][data-key]");
      if (!start || start !== end || !start.closest(`#${articleId}`)) return setSelection(null);
      const index = indexOf(start);
      const at = offsetsOf(index, range);
      if (!at) return setSelection(null);
      // Trim spaces at either end.
      let { start: s, end: e } = at;
      while (s < e && /\s/.test(index.text[s])) s++;
      while (e > s && /\s/.test(index.text[e - 1])) e--;
      if (e - s < 2) return setSelection(null);
      const quote = index.text.slice(s, Math.min(e, s + QUOTE_MAX));
      setSelection({ key: (start as HTMLElement).dataset.key!, quote, prefix: index.text.slice(Math.max(0, s - PREFIX_LENGTH), s) });
      setOpenHighlight(null);
      setOpenTerm(null);
    };
    document.addEventListener("selectionchange", onChange);
    return () => document.removeEventListener("selectionchange", onChange);
  }, [articleId]);

  // A tap on a highlight or a term opens it.
  useEffect(() => {
    const article = document.getElementById(articleId);
    if (!article) return;
    const onClick = (e: MouseEvent) => {
      if ((e.target as Element).closest("a, button, input, textarea, [data-no-annotate]")) return;
      const sel = window.getSelection();
      if (sel && !sel.isCollapsed) return;
      const p = pointAt(e.clientX, e.clientY);
      if (!p) return;
      const hit = <T,>(list: { range: Range }[], pick: (i: number) => T) => {
        for (let i = list.length - 1; i >= 0; i--) {
          try {
            if (list[i].range.isPointInRange(p.node, p.offset)) return pick(i);
          } catch {
            // Point in another document part: not this range.
          }
        }
        return null;
      };
      const ref = hit(refRanges.current, (i) => refRanges.current[i]);
      if (ref) {
        anchorRange.current = ref.range;
        setAnchor(ref.range.getBoundingClientRect());
        setOpenTerm(null);
        setOpenHighlight(null);
        setOpenRef({ ref: ref.ref, cardKey: ref.cardKey });
        return;
      }
      const h = hit(ranges.current.highlights, (i) => ranges.current.highlights[i]);
      if (h) {
        anchorRange.current = h.range;
        setAnchor(h.range.getBoundingClientRect());
        setOpenRef(null);
        setOpenTerm(null);
        setOpenHighlight(h.h);
        return;
      }
      const t = hit(ranges.current.terms, (i) => ranges.current.terms[i]);
      if (t) {
        anchorRange.current = t.range;
        setAnchor(t.range.getBoundingClientRect());
        setOpenRef(null);
        setOpenHighlight(null);
        setOpenTerm(t.t);
      }
    };
    article.addEventListener("click", onClick);
    return () => article.removeEventListener("click", onClick);
  }, [articleId]);

  // A word from "New terms in this lesson" opens the same box next to its button.
  useEffect(() => {
    const onOpen = (e: Event) => {
      const { home, id, el } = (e as CustomEvent<OpenTermDetail>).detail;
      const t = terms.find((x) => x.home === home && x.id === id);
      if (!t) return;
      const range = document.createRange();
      range.selectNodeContents(el);
      anchorRange.current = range;
      setAnchor(el.getBoundingClientRect());
      setOpenRef(null);
      setOpenHighlight(null);
      setOpenTerm(t);
    };
    window.addEventListener(OPEN_TERM_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_TERM_EVENT, onOpen);
  }, [terms]);

  // Keep the box next to its word while the page scrolls; close it when the
  // word leaves the screen (another card in Slides or Book).
  const anchored = openTerm !== null || openHighlight !== null || openRef !== null;
  useEffect(() => {
    if (!anchored) return;
    const follow = () => {
      const range = anchorRange.current;
      if (!range) return;
      const rect = range.getBoundingClientRect();
      if ((rect.width === 0 && rect.height === 0) || rect.bottom < 0 || rect.top > window.innerHeight) {
        setOpenTerm(null);
        setOpenHighlight(null);
        setOpenRef(null);
        return;
      }
      setAnchor(rect);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenTerm(null);
        setOpenHighlight(null);
        setOpenRef(null);
      }
    };
    window.addEventListener("scroll", follow, { passive: true, capture: true });
    window.addEventListener("resize", follow);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("scroll", follow, { capture: true });
      window.removeEventListener("resize", follow);
      window.removeEventListener("keydown", onKey);
    };
  }, [anchored]);

  const add = async (color: Color) => {
    if (!selection || !userId) return;
    const supabase = createClient();
    const { data, error } = await supabase
      .from("lesson_highlights")
      .insert({ standard, lesson, card_key: selection.key, quote: selection.quote, prefix: selection.prefix, color })
      .select("id, card_key, quote, prefix, color")
      .single();
    if (error || !data) {
      setMessage(error?.message.includes("Too many") ? "That's the most highlights for one lesson." : "The highlight wasn't saved. Please try again.");
      return;
    }
    setHighlights((list) => [...list, data as Highlight]);
    window.getSelection()?.removeAllRanges();
    setSelection(null);
    setMessage(null);
  };

  const markUnderstood = async (t: AnnotationTerm) => {
    if (!userId || saving) return;
    setSaving(true);
    const supabase = createClient();
    const { error } = await supabase
      .from("understood_words")
      .upsert({ kind: t.kind, standard: t.home, item_id: t.id }, { onConflict: "user_id,standard,item_id", ignoreDuplicates: true });
    setSaving(false);
    if (error) {
      setMessage(error.message.includes("Too many") ? "Your word bank is full." : "That wasn't saved. Please try again.");
      return;
    }
    setUnderstood((set) => new Set(set).add(`${t.home}:${t.id}`));
    setMessage(null);
    setOpenTerm(null);
  };

  const remove = async (h: Highlight) => {
    const supabase = createClient();
    const { error } = await supabase.from("lesson_highlights").delete().eq("id", h.id);
    if (error) return setMessage("Could not remove it. Please try again.");
    setHighlights((list) => list.filter((x) => x.id !== h.id));
    setOpenHighlight(null);
  };

  const recolor = async (h: Highlight, color: Color) => {
    const supabase = createClient();
    const { error } = await supabase.from("lesson_highlights").update({ color }).eq("id", h.id);
    if (error) return setMessage("Could not change it. Please try again.");
    setHighlights((list) => list.map((x) => (x.id === h.id ? { ...x, color } : x)));
    setOpenHighlight(null);
  };

  const sheet = "fixed inset-x-3 z-40 mx-auto max-w-md animate-fade-in rounded-xl border border-border bg-card p-3 shadow-soft sm:inset-x-auto sm:left-1/2 sm:w-[28rem] sm:-translate-x-1/2";
  const bottom = { bottom: "calc(var(--bottom-bar-height, 0px) + 5.5rem)" };
  const near = nearWord(anchor) ?? bottom;

  // Rendered on <body>: a transformed ancestor (page and card animations)
  // would otherwise make "fixed" boxes follow the lesson, not the screen.
  const onBody = (box: ReactNode) => (typeof document === "undefined" ? null : createPortal(box, document.body));

  if (selection) {
    return onBody(
      <div role="toolbar" aria-label="Highlight" className={sheet} style={bottom} data-no-annotate="">
        {userId ? (
          <div className="flex items-center gap-2">
            <Highlighter aria-hidden className="size-4 text-muted-foreground" />
            <span className="text-sm font-medium">Highlight</span>
            <span className="flex-1" />
            {COLORS.map((c) => (
              <button
                key={c.color}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => add(c.color)}
                aria-label={`Highlight in ${c.label}`}
                className="grid size-11 place-items-center rounded-full hover:bg-muted"
              >
                <span className={cn("size-7 rounded-full border border-foreground/15", c.swatch)} />
              </button>
            ))}
          </div>
        ) : (
          <Link href="/login" className="flex min-h-11 items-center gap-2 text-sm text-muted-foreground">
            <LogIn aria-hidden className="size-4" />
            Log in to highlight; your highlights follow you to every device.
          </Link>
        )}
        {message ? <p role="alert" className="mt-2 text-sm text-invalid-strong">{message}</p> : null}
      </div>
    );
  }

  if (openHighlight) {
    return onBody(
      <div role="dialog" aria-label="Your highlight" className={cn(sheet, "overflow-y-auto")} style={near} data-no-annotate="">
        <div className="flex items-center gap-1">
          <span className="text-sm font-medium">Your highlight</span>
          <span className="flex-1" />
          {COLORS.map((c) => (
            <button
              key={c.color}
              type="button"
              onClick={() => recolor(openHighlight, c.color)}
              aria-label={`Change to ${c.label}`}
              aria-pressed={openHighlight.color === c.color}
              className="grid size-11 place-items-center rounded-full hover:bg-muted"
            >
              <span className={cn("size-6 rounded-full border", c.swatch, openHighlight.color === c.color ? "border-foreground" : "border-foreground/15")} />
            </button>
          ))}
          <Button type="button" variant="ghost" size="icon" aria-label="Remove highlight" onClick={() => remove(openHighlight)}>
            <Trash2 aria-hidden />
          </Button>
          <Button type="button" variant="ghost" size="icon" aria-label="Close" onClick={() => setOpenHighlight(null)}>
            <X aria-hidden />
          </Button>
        </div>
        {message ? <p role="alert" className="mt-2 text-sm text-invalid-strong">{message}</p> : null}
      </div>
    );
  }

  if (openRef && refs) {
    const target = resolveRef(openRef.ref, refs);
    const title =
      openRef.ref.clause !== null
        ? `${target.kind === "coming" ? `SS ${target.number}` : target.standard.label}, clause ${openRef.ref.clause}`
        : target.kind === "coming"
          ? `SS ${target.number}`
          : target.standard.label;
    const here =
      target.kind === "part" && target.standard.slug === standard && target.lesson === lesson && target.card === openRef.cardKey;
    const href =
      target.kind === "part"
        ? target.standard.slug === standard && target.lesson === lesson
          ? target.card
            ? `#${target.card}`
            : null
          : `${routes.lesson(target.standard.slug!, target.lesson)}${target.card ? `#${target.card}` : ""}`
        : target.kind === "standard"
          ? routes.standard(target.standard.slug!)
          : null;
    return onBody(
      <div role="dialog" aria-label={title} className={cn(sheet, "overflow-y-auto")} style={near} data-no-annotate="">
        <div className="flex items-start gap-2">
          <Scale aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <p className="font-serif text-lg leading-snug font-semibold text-heading">{title}</p>
            {target.kind === "coming" ? (
              <>
                {target.standard ? <p className="mt-1 text-[0.9375rem] leading-relaxed">{target.standard.title}</p> : null}
                <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
                  <Clock aria-hidden className="size-4" />
                  This standard is being written. Coming soon.
                </p>
              </>
            ) : (
              <>
                <p className="mt-1 text-[0.9375rem] leading-relaxed">
                  {target.kind === "part" ? (target.label ?? target.lessonTitle) : target.standard.title}
                </p>
                {target.kind === "part" ? (
                  <p className="mt-1 text-sm text-muted-foreground">
                    {target.standard.label} · Lesson {target.lesson}: {target.lessonTitle}
                  </p>
                ) : null}
                {here ? (
                  <p className="mt-2 text-sm text-muted-foreground">You are reading this part now.</p>
                ) : href ? (
                  <Button asChild size="sm" className="mt-3">
                    <Link href={href} onClick={() => setOpenRef(null)}>
                      {target.kind === "standard" ? "Open the standard" : "Go to this part"}
                      <ArrowRight aria-hidden />
                    </Link>
                  </Button>
                ) : null}
              </>
            )}
          </div>
          <Button type="button" variant="ghost" size="icon" aria-label="Close" onClick={() => setOpenRef(null)}>
            <X aria-hidden />
          </Button>
        </div>
      </div>,
    );
  }

  if (openTerm) {
    return onBody(
      <div role="dialog" aria-label={`Term: ${openTerm.term}`} className={cn(sheet, "overflow-y-auto")} style={near} data-no-annotate="">
        <div className="flex items-start gap-2">
          {openTerm.kind === "expression" ? (
            <MessageSquareQuote aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
          ) : (
            <BookA aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
          )}
          <div className="min-w-0 flex-1">
            <p className="font-serif text-lg leading-snug font-semibold text-heading">
              {openTerm.term}
              {openTerm.arabic ? (
                <span lang="ar" dir="rtl" className="ml-2 font-arabic text-base font-normal text-muted-foreground">
                  {openTerm.arabic}
                </span>
              ) : null}
            </p>
            <p className="mt-1 text-[0.9375rem] leading-relaxed">{openTerm.meaning}</p>
            {openTerm.example ? (
              <p className="mt-2 border-l-2 border-note pl-3 text-sm leading-relaxed text-muted-foreground">
                <span className="font-medium text-foreground">Example: </span>
                {openTerm.example}
              </p>
            ) : null}
            {openTerm.clauses.length ? (
              <p className="mt-2 text-xs text-muted-foreground">Clause {openTerm.clauses.join(", ")}</p>
            ) : null}
            {openTerm.kind === "term" ? null : userId ? (
              <div className="mt-3">
                <Button type="button" size="sm" onClick={() => markUnderstood(openTerm)} disabled={saving}>
                  <Check aria-hidden />
                  {saving ? "Saving…" : "Understood"}
                </Button>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  Once you tap Understood, it won&apos;t be underlined again, and it goes to your word bank and flashcards.
                </p>
              </div>
            ) : userId === null ? (
              <Link href="/login" className="mt-3 flex min-h-11 items-center gap-2 text-sm text-muted-foreground">
                <LogIn aria-hidden className="size-4" />
                Log in to keep a word bank of the words you understand.
              </Link>
            ) : null}
            {message ? <p role="alert" className="mt-2 text-sm text-invalid-strong">{message}</p> : null}
          </div>
          <Button type="button" variant="ghost" size="icon" aria-label="Close" onClick={() => setOpenTerm(null)}>
            <X aria-hidden />
          </Button>
        </div>
      </div>
    );
  }

  return null;
}

/** Where to put a box for the tapped word: just below it, or just above it
 * when there is more room there. Null before anything is tapped. */
function nearWord(rect: DOMRect | null): CSSProperties | null {
  if (!rect || typeof window === "undefined") return null;
  const gap = 8;
  const margin = 12;
  const below = window.innerHeight - rect.bottom - margin;
  const above = rect.top - margin;
  if (below >= 240 || below >= above) {
    return { top: rect.bottom + gap, maxHeight: Math.max(160, below - gap) };
  }
  return { bottom: window.innerHeight - rect.top + gap, maxHeight: Math.max(160, above - gap) };
}
