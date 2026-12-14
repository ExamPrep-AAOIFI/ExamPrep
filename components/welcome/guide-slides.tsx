import { BookOpenText, Check, ClipboardCheck, Lock, RotateCcw, Swords, Trophy } from "lucide-react";

/*
 * The welcome guide: one feature per screen, with a small animated preview
 * drawn from the app's own pieces (no screenshots, so it stays right in every
 * theme). Used by /welcome (before sign-up) and /guide (from Help).
 */

export type GuideSlide = { id: string; title: string; line: string; preview: React.ReactNode };

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div aria-hidden className="mx-auto w-full max-w-[17rem] animate-guide rounded-2xl border border-border bg-card p-4 shadow-soft">
      {children}
    </div>
  );
}

function Bar({ w, tone = "bg-muted" }: { w: string; tone?: string }) {
  return <div className={`h-2 rounded-full ${tone}`} style={{ width: w }} />;
}

export const GUIDE_SLIDES: GuideSlide[] = [
  {
    id: "learn",
    title: "Learn in bite-size cards",
    line: "Each lesson is a short set of cards in plain words, with the clause behind every rule.",
    preview: (
      <Frame>
        <div className="flex items-center gap-2 text-xs font-semibold text-primary">
          <BookOpenText className="size-4" /> SS 1 · Lesson 1
        </div>
        <div className="mt-3 space-y-2">
          <Bar w="85%" tone="bg-heading/80" />
          <Bar w="100%" />
          <Bar w="92%" />
          <Bar w="60%" />
        </div>
        <div className="mt-3 inline-flex rounded-md bg-muted px-2 py-0.5 text-[0.6875rem] text-muted-foreground">clause 2/1/1</div>
        <div className="mt-3 flex gap-1">
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} className={`h-1 flex-1 rounded-full ${i < 2 ? "bg-primary" : "bg-border"}`} />
          ))}
        </div>
      </Frame>
    ),
  },
  {
    id: "unlock",
    title: "Prove it, unlock the next",
    line: "Pass each lesson's quiz with 80% to open the next one. Steady steps, real understanding.",
    preview: (
      <Frame>
        {[
          { n: "1", label: "Passed", icon: <Check className="size-3.5" />, tone: "bg-valid-soft text-valid-strong" },
          { n: "2", label: "Ready", icon: "2", tone: "bg-primary text-primary-foreground" },
          { n: "3", label: "Locked", icon: <Lock className="size-3.5" />, tone: "bg-muted text-muted-foreground" },
        ].map((row) => (
          <div key={row.n} className="flex items-center gap-3 border-b border-border py-2 last:border-0">
            <span className={`grid size-7 place-items-center rounded-lg text-xs font-semibold ${row.tone}`}>{row.icon}</span>
            <div className="flex-1 space-y-1.5">
              <Bar w="80%" tone="bg-heading/70" />
              <div className="text-[0.6875rem] text-muted-foreground">{row.label}</div>
            </div>
          </div>
        ))}
      </Frame>
    ),
  },
  {
    id: "review",
    title: "Never forget",
    line: "What you get wrong comes back in your daily review and flashcards, right when you need it.",
    preview: (
      <Frame>
        <div className="flex items-center justify-between text-xs font-semibold">
          <span className="flex items-center gap-1.5 text-primary">
            <RotateCcw className="size-4" /> Daily review
          </span>
          <span className="text-muted-foreground">6 due</span>
        </div>
        <div className="mt-3 rounded-xl border border-border p-3">
          <Bar w="90%" tone="bg-heading/70" />
          <div className="mt-3 grid grid-cols-2 gap-2">
            <span className="rounded-lg border border-valid bg-valid-soft py-1.5 text-center text-[0.6875rem] text-valid-strong">True</span>
            <span className="rounded-lg border border-border py-1.5 text-center text-[0.6875rem] text-muted-foreground">False</span>
          </div>
        </div>
      </Frame>
    ),
  },
  {
    id: "cpss",
    title: "Ready for CPSS",
    line: "Timed mock exams across every standard, and a study plan that counts down to your exam day.",
    preview: (
      <Frame>
        <div className="flex items-center gap-2 text-xs font-semibold text-gold-strong">
          <ClipboardCheck className="size-4" /> Mock exam
        </div>
        <div className="mt-3 flex items-baseline justify-between">
          <span className="font-serif text-2xl font-semibold text-heading">84</span>
          <span className="text-[0.6875rem] text-muted-foreground">days to CPSS</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
          <div className="h-full w-2/3 rounded-full bg-gold" />
        </div>
        <div className="mt-3 grid grid-cols-4 gap-1">
          {["A", "B", "C", "D"].map((l, i) => (
            <span key={l} className={`rounded-md py-1 text-center text-[0.6875rem] ${i === 2 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
              {l}
            </span>
          ))}
        </div>
      </Frame>
    ),
  },
  {
    id: "together",
    title: "Learn together",
    line: "Duel a friend, team up with classmates, and climb the weekly league. Learning sticks better with company.",
    preview: (
      <Frame>
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-primary">
            <Swords className="size-4" /> Live duel
          </span>
          <Trophy className="size-4 text-gold" />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 text-center">
          <div className="rounded-xl bg-secondary p-2">
            <div className="text-[0.6875rem] text-muted-foreground">You</div>
            <div className="font-serif text-xl font-semibold text-heading">42</div>
          </div>
          <div className="rounded-xl bg-muted p-2">
            <div className="text-[0.6875rem] text-muted-foreground">Aisha</div>
            <div className="font-serif text-xl font-semibold text-heading">38</div>
          </div>
        </div>
      </Frame>
    ),
  },
];
