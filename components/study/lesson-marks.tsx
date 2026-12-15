"use client";

import { Bookmark, BookmarkCheck, LogIn, NotebookPen, Sparkles } from "lucide-react";
import Link from "next/link";
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useState,
} from "react";

import { ReportButton } from "@/components/report/report-button";
import { AskHelper } from "@/components/study/ask-helper";
import { marksChanged } from "@/app/profile/actions";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { cn } from "@/lib/utils";

/*
 * Bookmarks and "My note" on lesson cards. Loaded once per lesson with the
 * browser client; row-level security keeps each student to their own rows.
 */

type Marks = {
  standard: string;
  lesson: number;
  /** null while loading or signed out. */
  userId: string | null;
  ready: boolean;
  bookmarks: Set<string>;
  notes: Map<string, string>;
  toggleBookmark: (key: string, title: string) => Promise<void>;
  saveNote: (key: string, title: string, body: string) => Promise<boolean>;
};

const MarksContext = createContext<Marks | null>(null);
const NOTE_MAX = 2000;

export function LessonMarksProvider({
  standard,
  lesson,
  children,
}: {
  standard: string;
  lesson: number;
  children: React.ReactNode;
}) {
  const [userId, setUserId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [bookmarks, setBookmarks] = useState<Set<string>>(new Set());
  const [notes, setNotes] = useState<Map<string, string>>(new Map());

  useEffect(() => {
    if (!getSupabaseEnv()) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- not configured: nothing to load
      setReady(true);
      return;
    }
    let cancelled = false;
    (async () => {
      const supabase = createClient();
      const { data } = await supabase.auth.getSession();
      const id = data.session?.user.id ?? null;
      if (!id) {
        if (!cancelled) setReady(true);
        return;
      }
      const [b, n] = await Promise.all([
        supabase.from("lesson_bookmarks").select("card_key").eq("standard", standard).eq("lesson", lesson),
        supabase.from("lesson_notes").select("card_key, body").eq("standard", standard).eq("lesson", lesson),
      ]);
      if (cancelled) return;
      setUserId(id);
      setBookmarks(new Set((b.data ?? []).map((r) => r.card_key as string)));
      setNotes(new Map((n.data ?? []).map((r) => [r.card_key as string, r.body as string])));
      setReady(true);
    })().catch(() => !cancelled && setReady(true));
    return () => {
      cancelled = true;
    };
  }, [standard, lesson]);

  const toggleBookmark = useCallback(
    async (key: string, title: string) => {
      if (!userId) return;
      const supabase = createClient();
      const on = bookmarks.has(key);
      // Optimistic: flip now, undo if the save fails.
      setBookmarks((prev) => {
        const next = new Set(prev);
        if (on) next.delete(key);
        else next.add(key);
        return next;
      });
      const { error } = on
        ? await supabase
            .from("lesson_bookmarks")
            .delete()
            .match({ standard, lesson, card_key: key })
        : await supabase
            .from("lesson_bookmarks")
            .upsert({ user_id: userId, standard, lesson, card_key: key, card_title: title.slice(0, 200) });
      if (!error) {
        void marksChanged();
      } else {
        console.error("[marks] bookmark not saved", error.code, error.message);
        setBookmarks((prev) => {
          const next = new Set(prev);
          if (on) next.add(key);
          else next.delete(key);
          return next;
        });
      }
    },
    [userId, bookmarks, standard, lesson],
  );

  const saveNote = useCallback(
    async (key: string, title: string, body: string) => {
      if (!userId) return false;
      const supabase = createClient();
      const text = body.trim().slice(0, NOTE_MAX);
      const { error } = text
        ? await supabase.from("lesson_notes").upsert({
            user_id: userId,
            standard,
            lesson,
            card_key: key,
            card_title: title.slice(0, 200),
            body: text,
            updated_at: new Date().toISOString(),
          })
        : await supabase.from("lesson_notes").delete().match({ standard, lesson, card_key: key });
      if (error) {
        console.error("[marks] note not saved", error.code, error.message);
        return false;
      }
      void marksChanged();
      setNotes((prev) => {
        const next = new Map(prev);
        if (text) next.set(key, text);
        else next.delete(key);
        return next;
      });
      return true;
    },
    [userId, standard, lesson],
  );

  const value = useMemo<Marks>(
    () => ({ standard, lesson, userId, ready, bookmarks, notes, toggleBookmark, saveNote }),
    [standard, lesson, userId, ready, bookmarks, notes, toggleBookmark, saveNote],
  );
  return <MarksContext value={value}>{children}</MarksContext>;
}

/** The bar at the end of each lesson card: bookmark, "My note" and "Report". */
/**
 * Bookmark, note, Ask and Report for one card. `compact` (Book mode) is one
 * short row in the Back / Next bar for the card on the page; its note and
 * Ask panels open above the bar, over the page, so the pages never move.
 */
export function CardTools({ cardKey, title, compact = false }: { cardKey: string; title: string; compact?: boolean }) {
  const marks = use(MarksContext);
  const noteId = useId();
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  if (!marks || !marks.ready) return <div className={compact ? "h-11" : "mt-10 h-11"} aria-hidden />;

  const saved = marks.notes.get(cardKey) ?? "";
  const text = draft ?? saved;
  const bookmarked = marks.bookmarks.has(cardKey);
  const extra = (
    <ReportButton
      where={title}
      location={{
        kind: "card",
        standard: marks.standard,
        lesson: marks.lesson,
        cardKey,
        cardTitle: title,
      }}
    />
  );

  if (!marks.userId) {
    return (
      <div className={cn("flex items-center gap-2", compact ? "flex-nowrap" : "mt-10 flex-wrap")}>
        <Link
          href="/login"
          className="inline-flex min-h-11 min-w-0 items-center gap-2 rounded-lg px-2 text-sm text-muted-foreground hover:bg-secondary hover:text-secondary-foreground"
        >
          <LogIn aria-hidden className="size-4 shrink-0" />
          <span className="truncate">
            {compact ? "Log in to bookmark, note and ask" : "Log in to bookmark, add notes and ask the study helper"}
          </span>
        </Link>
        <span className="flex-1" />
        {extra}
      </div>
    );
  }

  const panels = (
    <>
      <AskHelper standard={marks.standard} lesson={marks.lesson} cardKey={cardKey} open={asking} />
      {open ? noteForm() : null}
    </>
  );

  function noteForm() {
    return (
        <form
          id={noteId}
          className="mt-2 grid gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            setStatus("saving");
            const ok = await marks!.saveNote(cardKey, title, text);
            setStatus(ok ? "saved" : "error");
            if (ok) setDraft(null);
          }}
        >
          <label htmlFor={`${noteId}-text`} className="sr-only">
            My note on this card
          </label>
          <textarea
            id={`${noteId}-text`}
            value={text}
            maxLength={NOTE_MAX}
            rows={4}
            placeholder="Write a note for yourself…"
            onChange={(e) => {
              setDraft(e.target.value);
              setStatus("idle");
            }}
            className="w-full rounded-lg border border-input bg-card px-3 py-2.5 text-base leading-relaxed outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30"
          />
          <div className="flex items-center gap-3">
            <Button type="submit" size="sm" disabled={status === "saving" || text === saved}>
              {status === "saving" ? "Saving…" : "Save note"}
            </Button>
            <span aria-live="polite" className="text-sm text-muted-foreground">
              {status === "saved" ? "Saved" : status === "error" ? "Could not save. Try again." : `${text.length} / ${NOTE_MAX}`}
            </span>
          </div>
        </form>
    );
  }

  return (
    <div className={compact ? "relative" : "mt-10"}>
      <div className={cn("flex items-center gap-1", compact ? "flex-nowrap overflow-x-auto" : "flex-wrap")}>
        <Button
          variant="ghost"
          size="sm"
          aria-pressed={bookmarked}
          onClick={() => void marks.toggleBookmark(cardKey, title)}
          className={cn(bookmarked && "text-gold-strong")}
        >
          {bookmarked ? (
            <BookmarkCheck aria-hidden className="size-4 fill-gold/30" />
          ) : (
            <Bookmark aria-hidden className="size-4" />
          )}
          {bookmarked ? "Bookmarked" : "Bookmark"}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={open}
          aria-controls={noteId}
          onClick={() => setOpen(!open)}
          className={cn(saved && "text-primary")}
        >
          <NotebookPen aria-hidden className="size-4" />
          {saved ? "My note ✓" : "My note"}
        </Button>
        <Button variant="ghost" size="sm" aria-expanded={asking} onClick={() => setAsking(!asking)} className={cn(asking && "text-primary")}>
          <Sparkles aria-hidden className="size-4" />
          Ask
        </Button>
        <span className="flex-1" />
        {extra}
      </div>
      {compact ? (
        open || asking ? (
          <div className="surface absolute inset-x-0 bottom-full z-30 mb-2 max-h-[55dvh] overflow-y-auto p-3 shadow-lift">
            {panels}
          </div>
        ) : null
      ) : (
        panels
      )}
    </div>
  );
}
