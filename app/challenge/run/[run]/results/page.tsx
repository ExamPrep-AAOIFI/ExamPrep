import { RotateCcw } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { Notice } from "@/components/learning/notice";
import { ResultCard } from "@/components/learning/result-card";
import { BackLink } from "@/components/study/back-link";
import { Button } from "@/components/ui/button";
import { PageSection, PageShell } from "@/components/ui/page";
import { getCurrentUser } from "@/lib/auth/profile";
import { challengeRoutes } from "@/lib/challenge/routes";
import { CHALLENGE_TIME_ZONE_LABEL } from "@/lib/challenge/settings";
import { challengeDay, getRun, runResults } from "@/lib/challenge/solo";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Challenge results" };

type Props = PageProps<"/challenge/run/[run]/results">;

export default function RunResultsPage({ params }: Props) {
  return (
    <PageShell width="narrow">
      <Suspense fallback={<p className="text-muted-foreground" role="status">Loading your results…</p>}>
        <Results params={params} />
      </Suspense>
    </PageShell>
  );
}

async function Results({ params }: Pick<Props, "params">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { run: id } = await params;
  const supabase = await createClient();
  const run = await getRun(supabase, user.id, id);
  if (!run) notFound();
  if (!run.submitted_at) redirect(challengeRoutes.run(run.id));
  let items;
  try {
    items = await runResults(supabase, user.id, run);
  } catch {
    return <Notice tone="warning" title="Results could not be loaded">Please try again in a moment.</Notice>;
  }
  const daily = run.kind === "daily";
  return (
    <div>
      <BackLink href={challengeRoutes.home}>Challenge</BackLink>
      <section aria-labelledby="score-heading" className="surface mt-4 p-6 md:p-8">
        <p className="text-sm font-semibold tracking-[0.12em] text-primary uppercase">{daily ? (run.day === challengeDay() ? "Today's results" : "Daily challenge") : "Speed round"}</p>
        <h1 id="score-heading" className="mt-2 flex flex-wrap items-baseline gap-x-3 text-[2rem] leading-tight font-semibold tracking-tight">
          <span className="font-serif text-5xl text-heading tabular-nums">{run.points}</span>
          <span className="font-sans text-lg font-normal text-foreground/80">
            points · {run.correct} of {daily ? run.questions.length : run.answered} right
          </span>
        </h1>
        <p className="mt-3 text-muted-foreground">
          {daily
            ? `Come back after midnight ${CHALLENGE_TIME_ZONE_LABEL} for a new set.`
            : `${run.answered} answered before the time ran out.`}
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          {daily ? null : (
            <Button asChild size="lg">
              <Link href={challengeRoutes.speed}>
                <RotateCcw aria-hidden />
                Another round
              </Link>
            </Button>
          )}
          <Button asChild size="lg" variant={daily ? "default" : "outline"}>
            <Link href={challengeRoutes.home}>Back to Challenge</Link>
          </Button>
        </div>
      </section>
      {items.length > 0 ? (
        <PageSection id="answers" title="Your answers">
          <ol className="grid gap-4">
            {items.map((item, i) => (
              <li key={i}>
                <ResultCard item={item} number={i + 1} standard={item.standard} lesson={item.lesson} letters />
              </li>
            ))}
          </ol>
        </PageSection>
      ) : null}
    </div>
  );
}
