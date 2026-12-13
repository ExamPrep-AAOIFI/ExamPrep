import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { DailyGoalSection } from "@/components/profile/daily-goal-section";
import { ProfileSubPage } from "@/components/profile/sub-page";
import { getCurrentUser } from "@/lib/auth/profile";
import { getStreak } from "@/lib/profile/data";

export const metadata: Metadata = { title: "Daily goal" };

export default function DailyGoalPage() {
  return (
    <ProfileSubPage title="Daily goal" description="Minutes a day, and your streak.">
      <DailyGoal />
    </ProfileSubPage>
  );
}

async function DailyGoal() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { streak } = await getStreak(user);
  return (
    <div className="surface p-4 md:p-5">
      <DailyGoalSection goal={user.dailyGoalMinutes} streak={streak} />
    </div>
  );
}
