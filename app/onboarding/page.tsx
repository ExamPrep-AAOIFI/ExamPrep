import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { OnboardingFlow } from "@/components/onboarding/onboarding-flow";
import { getCurrentUser } from "@/lib/auth/profile";
import { getExamWindows } from "@/lib/exam/windows";
import { todayIn } from "@/lib/profile/dates";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Getting started" };

/** After sign-up (the proxy sends new accounts here until they finish). */
export default function OnboardingPage() {
  return (
    <main className="mx-auto flex min-h-[calc(100dvh-4rem)] w-full max-w-md flex-col px-4 pt-6 pb-10 sm:px-6">
      <Suspense fallback={null}>
        <Onboarding />
      </Suspense>
    </main>
  );
}

async function Onboarding() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.onboarded) redirect("/");
  const supabase = await createClient();
  const windows = await getExamWindows(supabase, todayIn(user.timeZone));
  return (
    <OnboardingFlow
      firstName={user.displayName.split(" ")[0] || user.displayName}
      initial={{
        role: user.learnerRole,
        goal: user.goal,
        examDate: user.examDate,
        dailyGoal: user.dailyGoalMinutes,
        studyTime: user.studyTime,
      }}
      windows={windows.map((w) => ({ examDate: w.examDate, label: w.label, registrationDeadline: w.registrationDeadline }))}
    />
  );
}
