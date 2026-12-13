import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { CreateTeamForm, JoinTeamForm } from "@/components/challenge/challenge-forms";
import { ChallengeHeader } from "@/components/challenge/challenge-header";
import { PageSection, PageShell } from "@/components/ui/page";
import { getCurrentUser } from "@/lib/auth/profile";
import { LIVE_QUESTIONS, LIVE_SECONDS_PER_QUESTION, TEAM_MAX_PLAYERS, TEAM_MIN_PLAYERS, TEAM_NAMES } from "@/lib/challenge/settings";

export const metadata: Metadata = { title: "Team challenge" };

export default function TeamPage() {
  return (
    <PageShell width="narrow">
      <ChallengeHeader
        title="Team challenge"
        description={`${TEAM_MIN_PLAYERS}–${TEAM_MAX_PLAYERS} players, ${TEAM_NAMES.a} against ${TEAM_NAMES.b}. ${LIVE_QUESTIONS} questions, ${LIVE_SECONDS_PER_QUESTION} seconds each.`}
      />
      <Suspense fallback={null}>
        <Team />
      </Suspense>
    </PageShell>
  );
}

async function Team() {
  if (!(await getCurrentUser())) redirect("/login");
  return (
    <>
      <PageSection id="join" title="Join with a code">
        <div className="surface p-4 md:p-5">
          <JoinTeamForm />
        </div>
      </PageSection>
      <PageSection id="host" title="Host one">
        <div className="surface p-4 md:p-5">
          <p className="mb-4 text-[0.9375rem] text-muted-foreground">
            You get a code to share. Players join the smaller team and can switch; you start when both teams have someone.
            The team with the higher average score wins.
          </p>
          <CreateTeamForm />
        </div>
      </PageSection>
    </>
  );
}
