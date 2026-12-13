import { Trophy } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { LeagueSetting } from "@/components/profile/league-setting";
import { ProfileSubPage } from "@/components/profile/sub-page";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { getCurrentUser } from "@/lib/auth/profile";
import { challengeRoutes } from "@/lib/challenge/routes";

export const metadata: Metadata = { title: "Weekly league" };

export default function LeagueSettingsPage() {
  return (
    <ProfileSubPage title="Weekly league" description="Whether others see you on the leaderboard.">
      <Setting />
    </ProfileSubPage>
  );
}

async function Setting() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return (
    <div className="grid gap-6">
      <div className="surface px-4 py-2 md:px-5">
        <LeagueSetting hidden={user.leagueHidden} />
      </div>
      <ListGroup>
        <ListRow href={challengeRoutes.league} icon={<Trophy />} tone="gold" title="Open the weekly league" details="This week's leaderboard" />
      </ListGroup>
    </div>
  );
}
