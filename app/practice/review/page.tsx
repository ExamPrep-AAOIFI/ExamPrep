import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { ActivityTracker } from "@/components/learning/activity-tracker";
import { Notice } from "@/components/learning/notice";
import { ReviewPlayer } from "@/components/practice/review-player";
import { BackLink } from "@/components/study/back-link";
import { PageShell } from "@/components/ui/page";
import { getCurrentUser } from "@/lib/auth/profile";
import { isVisibleItem } from "@/lib/practice/data";
import { startDailyReview } from "@/lib/practice/review";
import { practiceRoutes } from "@/lib/practice/routes";
import { todayIn } from "@/lib/profile/dates";
import { createAdminClient, MISSING_SECRET_MESSAGE } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Daily review" };

export default function DailyReviewPage() {
  return (
    <PageShell width="narrow">
      <BackLink href={practiceRoutes.home}>Practice</BackLink>
      <h1 className="mt-3 text-[2rem] leading-[1.1] font-normal tracking-tight text-heading md:text-[2.375rem]">Daily review</h1>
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
    items = await startDailyReview(db, user.id, todayIn(user.timeZone), user.dailyReviewSize, isVisibleItem);
  } catch (error) {
    console.error("[review] start failed", { error });
    return <Notice tone="warning" title="The review could not be loaded">Please try again in a moment.</Notice>;
  }
  if (items.length === 0) {
    return (
      <Notice title="Nothing due today">
        Questions you get wrong in a quiz, and flashcards you rate, come back here when they are due.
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
