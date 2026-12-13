import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { ReviewSizeSection } from "@/components/practice/review-size-section";
import { ProfileSubPage } from "@/components/profile/sub-page";
import { getCurrentUser } from "@/lib/auth/profile";
import { countDue } from "@/lib/practice/review";
import { todayIn } from "@/lib/profile/dates";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Daily review" };

export default function DailyReviewSizePage() {
  return (
    <ProfileSubPage title="Daily review" description="How many items your daily review shows.">
      <ReviewSize />
    </ProfileSubPage>
  );
}

async function ReviewSize() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  let due = 0;
  try {
    const counts = await countDue(await createClient(), user.id, todayIn(user.timeZone));
    due = counts.questions + counts.terms;
  } catch {
    // The table may not exist yet: show the setting anyway.
  }
  return (
    <div className="surface p-4 md:p-5">
      <ReviewSizeSection size={user.dailyReviewSize} due={due} />
    </div>
  );
}
