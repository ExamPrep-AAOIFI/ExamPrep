import { getCurrentUser } from "@/lib/auth/profile";
import { todayIn } from "@/lib/profile/dates";

import { ExamCountdown } from "./exam-countdown";

/** Home: the CPSS countdown, for students preparing for the exam. Use inside <Suspense>. */
export async function HomeExamCountdown() {
  const user = await getCurrentUser();
  if (!user || user.goal !== "cpss" || !user.examDate) return null;
  return <ExamCountdown examDate={user.examDate} today={todayIn(user.timeZone)} className="mt-10" />;
}
