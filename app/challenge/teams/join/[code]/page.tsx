import { Users } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { JoinTeamButton } from "@/components/challenge/challenge-forms";
import { Notice } from "@/components/learning/notice";
import { BackLink } from "@/components/study/back-link";
import { IconTile } from "@/components/ui/list-row";
import { PageShell } from "@/components/ui/page";
import { getCurrentUser } from "@/lib/auth/profile";
import { challengeRoutes } from "@/lib/challenge/routes";
import { getTeam, teamForCode } from "@/lib/challenge/teams";
import { createAdminClient, MISSING_SECRET_MESSAGE } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Join a team" };

export default function JoinTeamPage({ params }: PageProps<"/challenge/teams/join/[code]">) {
  return (
    <PageShell width="narrow">
      <BackLink href={challengeRoutes.teams}>Teams</BackLink>
      <Suspense fallback={<p className="mt-6 text-muted-foreground" role="status">Loading…</p>}>
        <Join params={params} />
      </Suspense>
    </PageShell>
  );
}

async function Join({ params }: { params: PageProps<"/challenge/teams/join/[code]">["params"] }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const db = createAdminClient();
  if (!db) return <Notice className="mt-6" tone="warning" title="Teams are not available">{MISSING_SECRET_MESSAGE}</Notice>;
  const { code } = await params;
  const team = await teamForCode(db, code);
  if (!team) {
    return (
      <Notice className="mt-6" tone="warning" title="This invite link isn't valid">
        Ask the team for a new link.
      </Notice>
    );
  }
  const mine = await getTeam(db, user.id, team.id);
  if (mine?.myStatus === "member") redirect(challengeRoutes.team(team.id));
  return (
    <div className="surface mt-6 flex flex-col items-start gap-4 p-4 md:p-5">
      <IconTile tone="soft" size="lg">
        <Users />
      </IconTile>
      <div>
        <h1 className="text-2xl font-semibold">Join {team.name}?</h1>
        <p className="mt-1 text-muted-foreground">You&apos;ll play in its team challenges. You can leave at any time.</p>
      </div>
      <JoinTeamButton code={code} />
    </div>
  );
}
