import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { GoalSection } from "@/components/profile/goal-section";
import { ProfileSubPage } from "@/components/profile/sub-page";
import { getCurrentUser } from "@/lib/auth/profile";
import { todayIn } from "@/lib/profile/dates";

export const metadata: Metadata = { title: "Goal and exam date" };

export default function GoalPage() {
  return (
    <ProfileSubPage title="Goal and exam date" description="Your choice saves as soon as you make it.">
      <Goal />
    </ProfileSubPage>
  );
}

async function Goal() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return (
    <div className="surface p-4 md:p-5">
      <GoalSection goal={user.goal} examDate={user.examDate} today={todayIn(user.timeZone)} />
    </div>
  );
}
