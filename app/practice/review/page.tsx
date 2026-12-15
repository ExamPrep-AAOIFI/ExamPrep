import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { ActivityTracker } from "@/components/learning/activity-tracker";
import { Notice } from "@/components/learning/notice";
import { ReviewPlayer } from "@/components/practice/review-player";
import { BackLink } from "@/components/study/back-link";
import { PageShell } from "@/components/ui/page";
import { getCurrentUser } from "@/lib/auth/profile";
import { isVisibleItem, withNewCards } from "@/lib/practice/data";
import { getDeck } from "@/lib/practice/flashcards";
import { startDailyReview } from "@/lib/practice/review";
import { practiceRoutes } from "@/lib/practice/routes";
import { todayIn } from "@/lib/profile/dates";
import { createAdminClient, MISSING_SECRET_MESSAGE } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Today's review" };

export default function DailyReviewPage() {
  return (
    <PageShell width="narrow">
      <BackLink href={practiceRoutes.home}>Practice</BackLink>
      <h1 className="mt-3 text-[2rem] leading-[1.1] font-normal tracking-tight text-heading md:text-[2.375rem]">Today&apos;s review</h1>
      <div className="mt-6">
        <Suspense fallback={<p className="text-muted-foreground" role="status">Loading…</p>}>
          <Review />
        </Suspense>
      </div>
    </PageShell>
  );
}

async function Review() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const db = createAdminClient();
  if (!db) return <Notice tone="warning">{MISSING_SECRET_MESSAGE}</Notice>;
  let items;
  try {
    const today = todayIn(user.timeZone);
    const [due, deck] = await Promise.all([
      startDailyReview(db, user.id, today, user.dailyReviewSize, isVisibleItem),
      getDeck(db, user.id, today),
    ]);
    // Due questions, mistakes and flashcards first, then new flashcards.
    items = withNewCards(due, deck.cards, user.dailyReviewSize);
  } catch (error) {
    console.error("[review] start failed", { error });
    return <Notice tone="warning" title="The review could not be loaded">Please try again in a moment.</Notice>;
  }
  if (items.length === 0) {
    return (
      <Notice title="Nothing due today">
        Questions you get wrong, and flashcards you study, come back here when they are due. New flashcards join as you
        start lessons.
      </Notice>
    );
  }
  return (
    <>
      <ActivityTracker />
      <ReviewPlayer items={items} />
    </>
  );
}
