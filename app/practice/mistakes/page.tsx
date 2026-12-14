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
import { MISTAKES_SESSION } from "@/lib/practice/settings";
import { todayIn } from "@/lib/profile/dates";
import { createAdminClient, MISSING_SECRET_MESSAGE } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "My mistakes" };

/**
 * My mistakes: every question answered wrongly in lesson quizzes, practice
 * quizzes, mock exams and the daily review, until it is answered right twice
 * in a row. Graded on the server like the daily review (same boxes).
 */
export default function MistakesPage() {
  return (
    <PageShell width="narrow">
      <BackLink href={practiceRoutes.home}>Practice</BackLink>
      <h1 className="mt-3 text-[2rem] leading-[1.1] font-normal tracking-tight text-heading md:text-[2.375rem]">My mistakes</h1>
      <p className="mt-2 text-[0.9375rem] text-muted-foreground">
        Questions you got wrong in quizzes and mock exams. Answer one right twice in a row and it leaves this list.
      </p>
      <div className="mt-6">
        <Suspense fallback={<p className="text-muted-foreground" role="status">Loading…</p>}>
          <Mistakes />
        </Suspense>
      </div>
    </PageShell>
  );
}

async function Mistakes() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const db = createAdminClient();
  if (!db) return <Notice tone="warning">{MISSING_SECRET_MESSAGE}</Notice>;
  let items;
  try {
    items = await startDailyReview(db, user.id, todayIn(user.timeZone), MISTAKES_SESSION, isVisibleItem, "mistakes");
  } catch (error) {
    console.error("[mistakes] start failed", { error });
    return <Notice tone="warning" title="Your mistakes could not be loaded">Please try again in a moment.</Notice>;
  }
  if (items.length === 0) {
    return (
      <Notice title="No mistakes to fix">
        Questions you get wrong in a lesson quiz, a practice quiz or a mock exam will appear here.
      </Notice>
    );
  }
  return (
    <>
      <ActivityTracker />
      <ReviewPlayer items={items} mode="mistakes" />
    </>
  );
}
