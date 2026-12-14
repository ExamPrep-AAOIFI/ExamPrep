import { Zap } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { StartRunForm } from "@/components/challenge/challenge-forms";
import { ChallengeHeader } from "@/components/challenge/challenge-header";
import { Notice } from "@/components/learning/notice";
import { IconTile } from "@/components/ui/list-row";
import { PageShell } from "@/components/ui/page";
import { getCurrentUser } from "@/lib/auth/profile";
import { SPEED_POINTS_PER_CORRECT, SPEED_ROUND_LENGTHS } from "@/lib/challenge/settings";
import { bestSpeed, hasPassedLesson, NEED_A_PASSED_LESSON } from "@/lib/challenge/solo";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Speed round" };

export default function SpeedPage() {
  return (
    <PageShell width="narrow">
      <ChallengeHeader
        title="Speed round"
        description="Answer as many as you can before the clock runs out. No second chances: each answer moves you on."
      />
      <Suspense fallback={<p className="mt-6 text-muted-foreground" role="status">Loading…</p>}>
        <Speed />
      </Suspense>
    </PageShell>
  );
}

async function Speed() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const supabase = await createClient();
  if (!(await hasPassedLesson(supabase, user.id))) return <NeedLesson />;
  const bests = await Promise.all(SPEED_ROUND_LENGTHS.map((s) => bestSpeed(supabase, user.id, s)));
  const played = SPEED_ROUND_LENGTHS.map((s, i) => ({ s, best: bests[i] })).filter((b) => b.best);
  return (
    <section className="surface mt-6 p-4 md:p-5">
      <div className="flex items-start gap-3">
        <IconTile tone="gold" size="lg">
          <Zap />
        </IconTile>
        <div>
          <h2 className="text-xl font-semibold">{played.length ? "Your best" : "Your first speed round"}</h2>
          {played.length ? (
            <p className="mt-0.5 font-medium text-heading tabular-nums">
              {played.map((b) => `${b.best!.points} in ${b.s} s`).join(" · ")}
            </p>
          ) : null}
          <p className="mt-0.5 text-[0.9375rem] text-muted-foreground">
            {SPEED_POINTS_PER_CORRECT} {SPEED_POINTS_PER_CORRECT === 1 ? "point" : "points"} for each right answer, nothing off for a wrong one. The clock starts as soon as you tap Start.
          </p>
        </div>
      </div>
      <div className="mt-5">
        <StartRunForm kind="speed" label="Start" />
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
