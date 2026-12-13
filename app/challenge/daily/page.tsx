import { CalendarDays } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { StartRunForm } from "@/components/challenge/challenge-forms";
import { ChallengeHeader } from "@/components/challenge/challenge-header";
import { Notice } from "@/components/learning/notice";
import { IconTile } from "@/components/ui/list-row";
import { PageShell } from "@/components/ui/page";
import { getCurrentUser } from "@/lib/auth/profile";
import { challengeRoutes } from "@/lib/challenge/routes";
import { CHALLENGE_TIME_ZONE_LABEL, DAILY_QUESTIONS, DAILY_POINTS_PER_CORRECT } from "@/lib/challenge/settings";
import { challengeDay, getTodayRun, hasPassedLesson, NEED_A_PASSED_LESSON } from "@/lib/challenge/solo";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Daily challenge" };

export default function DailyPage() {
  return (
    <PageShell width="narrow">
      <ChallengeHeader
        title="Daily challenge"
        description={`${DAILY_QUESTIONS} questions, the same for everyone today. A new set at midnight ${CHALLENGE_TIME_ZONE_LABEL}.`}
      />
      <Suspense fallback={<p className="mt-6 text-muted-foreground" role="status">Loading…</p>}>
        <Daily />
      </Suspense>
    </PageShell>
  );
}

async function Daily() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const supabase = await createClient();
  const run = await getTodayRun(supabase, user.id);
  if (run?.submitted_at) redirect(challengeRoutes.runResults(run.id));
  if (!run && !(await hasPassedLesson(supabase, user.id))) return <NeedLesson />;
  const day = new Date(`${challengeDay()}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
  return (
    <section className="surface mt-6 p-4 md:p-5">
      <div className="flex items-start gap-3">
        <IconTile tone="primary" size="lg">
          <CalendarDays />
        </IconTile>
        <div>
          <h2 className="text-xl font-semibold">{day}</h2>
          <p className="mt-0.5 text-[0.9375rem] text-muted-foreground">
            One try a day · {DAILY_POINTS_PER_CORRECT} points for each right answer · see why after each one
          </p>
        </div>
      </div>
      <div className="mt-5">
        <StartRunForm kind="daily" label={run ? "Carry on" : "Start today's challenge"} />
      </div>
    </section>
  );
}

function NeedLesson() {
  return (
    <Notice className="mt-6" tone="info" title="Pass a lesson first">
      {NEED_A_PASSED_LESSON}
    </Notice>
  );
}
