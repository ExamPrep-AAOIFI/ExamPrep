import { CalendarDays, Swords, Users, Zap } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { ChallengeHeader } from "@/components/challenge/challenge-header";
import { Notice } from "@/components/learning/notice";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { PageSection, PageShell } from "@/components/ui/page";
import { getCurrentUser } from "@/lib/auth/profile";
import { listMatches } from "@/lib/challenge/live";
import { challengeRoutes } from "@/lib/challenge/routes";
import { teamScores } from "@/lib/challenge/scores";
import { MY_CHALLENGES_LIMIT } from "@/lib/challenge/settings";
import { listRuns } from "@/lib/challenge/solo";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "My challenges" };

export default function MyChallengesPage() {
  return (
    <PageShell width="narrow">
      <ChallengeHeader title="My challenges" description="Your daily challenges, speed rounds, duels and team challenges." />
      <Suspense fallback={<p className="mt-6 text-muted-foreground" role="status">Loading…</p>}>
        <Mine />
      </Suspense>
    </PageShell>
  );
}

async function Mine() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const zone = user.timeZone ?? "UTC";
  const date = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: zone });
  const supabase = await createClient();
  const admin = createAdminClient();
  let runs, matches;
  try {
    [runs, matches] = await Promise.all([
      listRuns(supabase, user.id, MY_CHALLENGES_LIMIT),
      admin ? listMatches(admin, user.id, MY_CHALLENGES_LIMIT) : Promise.resolve([]),
    ]);
  } catch (error) {
    console.error("[challenge] mine failed", { error });
    return <Notice className="mt-6" tone="warning" title="Your challenges could not be loaded">Please try again in a moment.</Notice>;
  }

  return (
    <>
      <PageSection id="live" title="Duels and team challenges">
        {matches.length ? (
          <ListGroup>
            {matches.map(({ match, me, players, names }) => {
              const others = players.filter((p) => p.user_id !== user.id && (p.status === "joined" || p.status === "left"));
              let outcome: string;
              if (match.status === "finished") {
                if (match.kind === "team") {
                  const t = teamScores(players);
                  const win = t.a.average === t.b.average ? null : t.a.average > t.b.average ? "a" : "b";
                  const winName = win === "a" ? match.home_team_name : match.away_team_name;
                  outcome = win ? (win === me.team ? "Your team won" : `${winName ?? "The other team"} won`) : "Draw";
                } else {
                  const best = Math.max(...others.map((o) => o.score), 0);
                  outcome = me.score > best ? "Won" : me.score === best ? "Draw" : "Lost";
                }
                outcome += ` · ${me.score} points`;
              } else if (match.status === "live") outcome = "Playing now";
              else if (match.status === "lobby") outcome = me.status === "invited" ? "Invite waiting" : "Waiting to start";
              else outcome = match.status === "expired" ? "Expired" : "Cancelled";
              const opponent = players.find((p) => p.user_id !== user.id);
              const title =
                match.kind === "duel"
                  ? `Duel with ${opponent ? (names[opponent.user_id] ?? "a player") : "a player"}`
                  : `${match.home_team_name ?? "Team"} vs ${match.away_team_name ?? "Team"}`;
              return (
                <ListRow
                  key={match.id}
                  href={challengeRoutes.match(match.id)}
                  icon={match.kind === "duel" ? <Swords /> : <Users />}
                  tone={match.status === "finished" ? "soft" : match.status === "live" || match.status === "lobby" ? "primary" : "muted"}
                  title={title}
                  details={`${date(match.created_at)} · ${outcome}`}
                />
              );
            })}
          </ListGroup>
        ) : (
          <p className="px-1 text-[0.9375rem] text-muted-foreground">No duels or team challenges yet.</p>
        )}
      </PageSection>

      <PageSection id="solo" title="Daily challenges and speed rounds">
        {runs.length ? (
          <ListGroup>
            {runs.map((r) => (
              <ListRow
                key={r.id}
                href={challengeRoutes.runResults(r.id)}
                icon={r.kind === "daily" ? <CalendarDays /> : <Zap />}
                tone={r.kind === "daily" ? "soft" : "gold"}
                title={`${r.kind === "daily" ? "Daily challenge" : "Speed round"} · ${r.points} points`}
                details={`${date(r.started_at)} · ${r.correct} of ${r.kind === "daily" ? r.questions.length : r.answered} right`}
              />
            ))}
          </ListGroup>
        ) : (
          <p className="px-1 text-[0.9375rem] text-muted-foreground">No daily challenges or speed rounds yet.</p>
        )}
      </PageSection>
    </>
  );
}
