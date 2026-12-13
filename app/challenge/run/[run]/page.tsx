import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { RunPlayer } from "@/components/challenge/run-player";
import { ActivityTracker } from "@/components/learning/activity-tracker";
import { BackLink } from "@/components/study/back-link";
import { getCurrentUser } from "@/lib/auth/profile";
import { viewOf } from "@/lib/challenge/pool";
import { challengeRoutes } from "@/lib/challenge/routes";
import { getRun, isOver, settleRun } from "@/lib/challenge/solo";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Challenge" };

type Props = PageProps<"/challenge/run/[run]">;

export default function RunPage({ params }: Props) {
  return (
    <main className="mx-auto flex min-h-[calc(100dvh-3.5rem)] w-full max-w-2xl flex-1 flex-col px-4 pt-6 sm:px-6 md:pt-10">
      <Suspense fallback={<p className="text-muted-foreground" role="status">Loading…</p>}>
        <Run params={params} />
      </Suspense>
    </main>
  );
}

async function Run({ params }: Pick<Props, "params">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { run: id } = await params;
  const run = await getRun(await createClient(), user.id, id);
  if (!run) notFound();
  if (run.submitted_at || isOver(run)) {
    const db = createAdminClient();
    if (db) await settleRun(db, user.id, run);
    redirect(challengeRoutes.runResults(run.id));
  }
  const serverNow = new Date().getTime();
  return (
    <div className="flex flex-1 flex-col">
      <ActivityTracker />
      <BackLink href={challengeRoutes.home}>Challenge</BackLink>
      <p className="mt-3 text-sm font-semibold tracking-[0.12em] text-primary uppercase">
        {run.kind === "daily" ? "Daily challenge" : "Speed round"}
      </p>
      <div className="mt-4 flex flex-1 flex-col">
        <RunPlayer
          runId={run.id}
          kind={run.kind}
          total={run.questions.length}
          initial={{ position: run.answered, question: viewOf(run.questions[run.answered]) }}
          initialTotals={{ correct: run.correct, points: run.points }}
          deadline={run.deadline_at ? new Date(run.deadline_at).getTime() : null}
          serverNow={serverNow}
        />
      </div>
    </div>
  );
}
