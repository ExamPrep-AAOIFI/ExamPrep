import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AboutYouSection } from "@/components/profile/about-you-section";
import { GoalSection } from "@/components/profile/goal-section";
import { ProfileSubPage } from "@/components/profile/sub-page";
import { getCurrentUser } from "@/lib/auth/profile";
import { todayIn } from "@/lib/profile/dates";

export const metadata: Metadata = { title: "Goal and exam date" };

export default function GoalPage() {
  return (
    <ProfileSubPage title="Goal and exam date" description="Your goal, your exam date, and how you like to study.">
      <Goal />
    </ProfileSubPage>
  );
}

async function Goal() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return (
    <div className="grid gap-6">
      <div className="surface p-4 md:p-5">
        <GoalSection goal={user.goal} examDate={user.examDate} today={todayIn(user.timeZone)} />
      </div>
      <div className="surface p-4 md:p-5">
        <AboutYouSection role={user.learnerRole} studyTime={user.studyTime} restDay={user.restDay} />
      </div>
    </div>
  );
}
