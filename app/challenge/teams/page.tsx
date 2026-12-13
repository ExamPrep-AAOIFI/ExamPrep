import { Users } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { CreateTeamForm } from "@/components/challenge/challenge-forms";
import { ChallengeHeader } from "@/components/challenge/challenge-header";
import { Notice } from "@/components/learning/notice";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { PageSection, PageShell } from "@/components/ui/page";
import { getCurrentUser } from "@/lib/auth/profile";
import { challengeRoutes } from "@/lib/challenge/routes";
import { TEAM_MAX_MEMBERS, TEAM_MIN_MEMBERS, TEAM_MIN_PLAYERS_PER_SIDE } from "@/lib/challenge/settings";
import { listMyTeams } from "@/lib/challenge/teams";
import { createAdminClient, MISSING_SECRET_MESSAGE } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Teams" };

export default function TeamsPage() {
  return (
    <PageShell width="narrow">
      <ChallengeHeader
        title="Team challenge"
        description={`Make a team of ${TEAM_MIN_MEMBERS}–${TEAM_MAX_MEMBERS}, then challenge another team to a live match.`}
      />
      <Suspense fallback={<p className="mt-6 text-muted-foreground" role="status">Loading…</p>}>
        <Teams />
      </Suspense>
    </PageShell>
  );
}

async function Teams() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const db = createAdminClient();
  if (!db) return <Notice className="mt-6" tone="warning" title="Teams are not available">{MISSING_SECRET_MESSAGE}</Notice>;
  let teams;
  try {
    teams = await listMyTeams(db, user.id);
  } catch (error) {
    console.error("[teams] list failed", { error });
    return <Notice className="mt-6" tone="warning" title="Your teams could not be loaded">Please try again in a moment.</Notice>;
  }
  return (
    <>
      <PageSection id="mine" title="Your teams">
        {teams.length > 0 ? (
          <ListGroup>
            {teams.map((t) => (
              <ListRow
                key={t.id}
                href={challengeRoutes.team(t.id)}
                icon={<Users />}
                tone={t.myStatus === "invited" ? "gold" : "soft"}
                title={t.name}
                details={[
                  t.myStatus === "invited" ? "Invite waiting" : t.isCreator ? "You created it" : "Member",
                  `${t.memberCount} ${t.memberCount === 1 ? "member" : "members"}`,
                ].join(" · ")}
              />
            ))}
          </ListGroup>
        ) : (
          <p className="px-1 text-[0.9375rem] text-muted-foreground">You&apos;re not in a team yet. Create one, or ask a friend for their invite link.</p>
        )}
      </PageSection>
      <PageSection id="create" title="Create a team">
        <div className="surface p-4 md:p-5">
          <CreateTeamForm />
        </div>
      </PageSection>
      <ul className="mt-6 list-disc space-y-1 pl-5 text-[0.9375rem] leading-relaxed text-foreground/90">
        <li>Invite people by username or share the team&apos;s invite link. They can accept or decline.</li>
        <li>
          The creator challenges another team by its name. The match starts once at least {TEAM_MIN_PLAYERS_PER_SIDE} players of each team are in
          the lobby.
        </li>
        <li>The team score is the average of its players&apos; scores, so a smaller team can still win.</li>
      </ul>
    </>
  );
}
