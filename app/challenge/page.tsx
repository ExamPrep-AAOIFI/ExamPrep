import { CalendarDays, History, LogIn, Swords, Trophy, Users, Zap } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { InviteListener } from "@/components/challenge/invite-listener";
import { Notice } from "@/components/learning/notice";
import { Button } from "@/components/ui/button";
import { InfoButton, InfoLine } from "@/components/ui/info-button";
import { IconTile, ListGroup, ListRow } from "@/components/ui/list-row";
import { PageSection, PageShell, PageTitle } from "@/components/ui/page";
import { CpssOnly } from "@/components/mode/cpss-only";
import { getCurrentUser } from "@/lib/auth/profile";
import { isOnPathway } from "@/lib/learning/progress";
import { pendingInvites } from "@/lib/challenge/live";
import { challengeRoutes } from "@/lib/challenge/routes";
import {
  CHALLENGE_TIME_ZONE_LABEL,
  DAILY_QUESTIONS,
  LIVE_QUESTION_COUNTS,
  SPEED_ROUND_LENGTHS,
  TEAM_MAX_MEMBERS,
  TEAM_MIN_MEMBERS,
} from "@/lib/challenge/settings";
import { bestSpeed, getTodayRun, runSeconds } from "@/lib/challenge/solo";
import { listMyTeams } from "@/lib/challenge/teams";
import { leagueTable } from "@/lib/league/data";
import { leagueWeek } from "@/lib/league/week";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Challenge" };

export default function ChallengePage() {
  return (
    <PageShell width="narrow">
      <PageTitle
        eyebrow="Test yourself"
        title="Challenge"
        description="Against the clock, and each other, on the standards you study."
      />
      <Suspense fallback={<p className="mt-10 text-muted-foreground" role="status">Loading…</p>}>
        <ChallengeHome />
      </Suspense>
    </PageShell>
  );
}

async function ChallengeHome() {
  if (!getSupabaseEnv()) {
    return <Notice className="mt-10" tone="warning" title="Challenges are not set up yet">Sign-in is not configured on this site.</Notice>;
  }
  const user = await getCurrentUser();
  if (!user) {
    return (
      <div className="surface mt-10 flex flex-col items-start gap-4 p-4 md:p-5">
        <IconTile tone="soft" size="lg">
          <Trophy />
        </IconTile>
        <div>
          <h2 className="text-xl font-semibold">Log in to take a challenge</h2>
          <p className="mt-1 text-muted-foreground">Your scores, duels and team challenges are saved to your account.</p>
        </div>
        <Button asChild size="lg">
          <Link href="/login">
            <LogIn aria-hidden />
            Log in
          </Link>
        </Button>
      </div>
    );
  }
  if (!isOnPathway(user)) return <CpssOnly what="Challenge" />;


  const supabase = await createClient();
  const admin = createAdminClient();
  let today, best, invites, teams, league;
  try {
    [today, best, invites, teams, league] = await Promise.all([
      getTodayRun(supabase, user.id),
      bestSpeed(supabase, user.id),
      admin ? pendingInvites(admin, user.id) : Promise.resolve([]),
      admin ? listMyTeams(admin, user.id) : Promise.resolve([]),
      myLeagueRow(supabase, user.id),
    ]);
  } catch (error) {
    console.error("[challenge] home failed", { error });
    return <Notice className="mt-10" tone="warning" title="Challenges could not be loaded">Please try again in a moment.</Notice>;
  }

  const teamInvites = teams.filter((t) => t.myStatus === "invited");
  const myTeams = teams.filter((t) => t.myStatus === "member");
  return (
    <>
      <InviteListener userId={user.id} />
      {invites.length > 0 || teamInvites.length > 0 ? (
        <PageSection id="invites" title="Waiting for you">
          <ListGroup>
            {invites.map((i) => (
              <ListRow
                key={i.matchId}
                href={challengeRoutes.match(i.matchId)}
                icon={i.kind === "duel" ? <Swords /> : <Users />}
                tone="gold"
                title={i.title}
                details={i.kind === "duel" ? "Duel · tap to accept or decline" : "Team challenge · tap to join the lobby"}
              />
            ))}
            {teamInvites.map((t) => (
              <ListRow
                key={t.id}
                href={challengeRoutes.team(t.id)}
                icon={<Users />}
                tone="gold"
                title={`Join ${t.name}?`}
                details={`Team invite · ${t.memberCount} ${t.memberCount === 1 ? "member" : "members"}`}
              />
            ))}
          </ListGroup>
        </PageSection>
      ) : null}

      <PageSection
        id="mine"
        title="League"
        action={
          <InfoButton title="The weekly league">
            <p>Points from every challenge add up each week. Check it on Mondays to see where you finished.</p>
          </InfoButton>
        }
      >
        <ListGroup>
          <ListRow
            href={challengeRoutes.league}
            icon={<Trophy />}
            tone="gold"
            title="Weekly league"
            details={league?.me ? `${ordinalRank(league.me.rank)} this week · ${league.me.points} points` : "Earn points from every challenge"}
          />
          <ListRow href={challengeRoutes.mine} icon={<History />} tone="muted" title="My challenges" details="Scores, duels and team results" />
        </ListGroup>
      </PageSection>

      <PageSection
        id="solo"
        title="Solo"
        action={
          <InfoButton title="Solo challenges">
            <InfoLine label="Daily challenge">
              Once a day, a quick warm-up. Everyone gets the same {DAILY_QUESTIONS} questions; a new set comes at
              midnight {CHALLENGE_TIME_ZONE_LABEL}.
            </InfoLine>
            <InfoLine label="Speed round">When you have a spare minute and want to test your recall.</InfoLine>
          </InfoButton>
        }
      >
        <ListGroup>
          <ListRow
            href={today?.submitted_at ? challengeRoutes.runResults(today.id) : challengeRoutes.daily}
            icon={<CalendarDays />}
            tone={today?.submitted_at ? "valid" : "primary"}
            title="Daily challenge"
            details={
              today?.submitted_at
                ? `Done today · ${today.correct} of ${today.questions.length} · ${today.points} points`
                : `${DAILY_QUESTIONS} questions · new every day`
            }
          />
          <ListRow
            href={challengeRoutes.speed}
            icon={<Zap />}
            tone="gold"
            title="Speed round"
            details={best ? `Best ${best.points} points · ${runSeconds(best)} s` : `${SPEED_ROUND_LENGTHS.join(", ")} seconds on the clock`}
          />
        </ListGroup>
      </PageSection>

      <PageSection
        id="live"
        title="With others"
        action={
          <InfoButton title="Challenges with others">
            <p>With friends or classmates, for fun and motivation. Questions only come from lessons every player has passed.</p>
            <p>Challenges count towards your daily minutes and streak, never your lesson progress.</p>
          </InfoButton>
        }
      >
        <ListGroup>
          <ListRow
            href={challengeRoutes.duel}
            icon={<Swords />}
            tone="soft"
            title="Challenge a friend"
            details={`Live duel · ${LIVE_QUESTION_COUNTS.join(", ")} questions`}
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
        </ListGroup>
      </PageSection>
    </>
  );
}

/** My place this week (null if no points yet, or the league can't be read). */
async function myLeagueRow(supabase: Awaited<ReturnType<typeof createClient>>, userId: string) {
  try {
    const table = await leagueTable(supabase, leagueWeek(), userId);
    return { me: table.find((r) => r.isMe) ?? null };
  } catch {
    return { me: null };
  }
}

function ordinalRank(n: number): string {
  const v = n % 100;
  const suffix = v >= 11 && v <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th";
  return `${n}${suffix}`;
}
