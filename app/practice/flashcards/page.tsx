import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { ActivityTracker } from "@/components/learning/activity-tracker";
import { Notice } from "@/components/learning/notice";
import { FlashcardDeck } from "@/components/practice/flashcard-deck";
import { PageShell } from "@/components/ui/page";
import { getCurrentUser } from "@/lib/auth/profile";
import { isOnPathway } from "@/lib/learning/progress";
import { studySession } from "@/lib/practice/data";
import { getDeck } from "@/lib/practice/flashcards";
import { practiceRoutes } from "@/lib/practice/routes";
import { todayIn } from "@/lib/profile/dates";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Flashcards" };

type Props = PageProps<"/practice/flashcards">;

export default function FlashcardsPage({ searchParams }: Props) {
  return (
    <PageShell width="narrow">
      <h1 className="mt-3 text-[2rem] leading-[1.1] font-normal tracking-tight text-heading md:text-[2.375rem]">Flashcards</h1>
      <p className="mt-1.5 text-[0.9375rem] text-muted-foreground">
        Arabic and finance terms from the standards. Study the ones due, or browse them all.
      </p>
      <div className="mt-6">
        <Suspense fallback={<p className="text-muted-foreground" role="status">Loading…</p>}>
          <Deck searchParams={searchParams} />
        </Suspense>
      </div>
    </PageShell>
  );
}

async function Deck({ searchParams }: Pick<Props, "searchParams">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const mode = (await searchParams).mode === "browse" ? "browse" : "study";
  const supabase = await createClient();
  let deck;
  try {
    deck = await getDeck(supabase, user.id, todayIn(user.timeZone), !isOnPathway(user));
  } catch (error) {
    console.error("[flashcards] load failed", { error });
    return <Notice tone="warning" title="Flashcards could not be loaded">Please try again in a moment.</Notice>;
  }
  const cards = mode === "browse" ? deck.cards : studySession(deck.cards);

  return (
    <>
      <ActivityTracker />
      <nav aria-label="Mode" className="mb-6 grid grid-cols-2 gap-1 rounded-xl border border-border bg-muted p-1">
        {(["study", "browse"] as const).map((m) => (
          <Link
            key={m}
            href={m === "browse" ? practiceRoutes.flashcards("browse") : practiceRoutes.flashcards()}
            aria-current={m === mode ? "page" : undefined}
            className={cn(
              "grid min-h-11 place-items-center rounded-lg text-[0.9375rem] font-semibold text-muted-foreground transition-colors hover:text-foreground",
              m === mode && "bg-card text-primary shadow-soft ring-1 ring-primary",
            )}
          >
            {m === "browse" ? "Browse all" : "Study"}
          </Link>
        ))}
      </nav>
      {deck.cards.length === 0 ? (
        <Notice title="No flashcards yet">Start a lesson: its terms appear here.</Notice>
      ) : cards.length === 0 ? (
        <Notice title="No cards due">Every card is scheduled for later. Browse all to flip through them anyway.</Notice>
      ) : (
        <FlashcardDeck key={mode} cards={cards} mode={mode} />
      )}
    </>
  );
}
