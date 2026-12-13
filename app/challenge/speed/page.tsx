import { Zap } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { StartRunForm } from "@/components/challenge/challenge-forms";
import { ChallengeHeader } from "@/components/challenge/challenge-header";
import { IconTile } from "@/components/ui/list-row";
import { PageShell } from "@/components/ui/page";
import { getCurrentUser } from "@/lib/auth/profile";
import { POINTS_PER_CORRECT, SPEED_ROUND_SECONDS } from "@/lib/challenge/settings";
import { bestSpeed } from "@/lib/challenge/solo";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Speed round" };

export default function SpeedPage() {
  return (
    <PageShell width="narrow">
      <ChallengeHeader
        title="Speed round"
        description={`Answer as many as you can in ${SPEED_ROUND_SECONDS} seconds. No second chances: each answer moves you on.`}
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
  const best = await bestSpeed(await createClient(), user.id);
  return (
    <section className="surface mt-6 p-4 md:p-5">
      <div className="flex items-start gap-3">
        <IconTile tone="gold" size="lg">
          <Zap />
        </IconTile>
        <div>
          <h2 className="text-xl font-semibold">{best ? `Your best: ${best.points} points` : "Your first speed round"}</h2>
          <p className="mt-0.5 text-[0.9375rem] text-muted-foreground">
            {POINTS_PER_CORRECT} points for each right answer. The clock starts as soon as you tap Start.
          </p>
        </div>
      </div>
      <div className="mt-5">
        <StartRunForm kind="speed" label="Start" />
      </div>
    </section>
  );
}
