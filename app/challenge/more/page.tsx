import { History, Users, Zap } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { ChallengeHeader } from "@/components/challenge/challenge-header";
import { Notice } from "@/components/learning/notice";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { PageSection, PageShell } from "@/components/ui/page";
import { getCurrentUser } from "@/lib/auth/profile";
import { challengeRoutes } from "@/lib/challenge/routes";
import { SPEED_ROUND_LENGTHS, TEAM_MAX_MEMBERS, TEAM_MIN_MEMBERS } from "@/lib/challenge/settings";
import { bestSpeed, runSeconds } from "@/lib/challenge/solo";
import { listMyTeams } from "@/lib/challenge/teams";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "More challenges" };

/** The challenges that are not on the Challenge hub: speed round, teams and results. */
export default function MoreChallengesPage() {
  return (
    <PageShell width="narrow">
      <ChallengeHeader title="More challenges" description="A speed round, team challenges and your past results." />
      <Suspense fallback={<p className="mt-6 text-muted-foreground" role="status">Loading…</p>}>
        <More />
      </Suspense>
    </PageShell>
  );
}

async function More() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const supabase = await createClient();
  const admin = createAdminClient();
  let best, teams;
  try {
    [best, teams] = await Promise.all([bestSpeed(supabase, user.id), admin ? listMyTeams(admin, user.id) : Promise.resolve([])]);
  } catch (error) {
    console.error("[challenge] more failed", { error });
    return <Notice className="mt-6" tone="warning" title="This page could not be loaded">Please try again in a moment.</Notice>;
  }
  const myTeams = teams.filter((t) => t.myStatus === "member");
  return (
    <PageSection id="more" title="Challenges">
      <ListGroup>
        <ListRow
          href={challengeRoutes.speed}
          icon={<Zap />}
          tone="gold"
          title="Speed round"
          details={best ? `Best ${best.points} points · ${runSeconds(best)} s` : `${SPEED_ROUND_LENGTHS.join(", ")} seconds on the clock`}
        />
        <ListRow
          href={challengeRoutes.teams}
          icon={<Users />}
          tone="soft"
          title="Team challenge"
          details={
            myTeams.length > 0
              ? `${myTeams.length === 1 ? myTeams[0].name : `${myTeams.length} teams`} · team vs team`
              : `Teams of ${TEAM_MIN_MEMBERS}–${TEAM_MAX_MEMBERS} · team vs team`
          }
        />
        <ListRow href={challengeRoutes.mine} icon={<History />} tone="muted" title="My challenges" details="Scores, duels and team results" />
      </ListGroup>
    </PageSection>
  );
}
