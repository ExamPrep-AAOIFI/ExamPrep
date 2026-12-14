import { Crown, EyeOff, Medal } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { ChallengeHeader } from "@/components/challenge/challenge-header";
import { Notice } from "@/components/learning/notice";
import { Avatar } from "@/components/profile/avatar";
import { CountryFlag } from "@/components/profile/country-flag";
import { PageSection, PageShell } from "@/components/ui/page";
import { getCurrentUser } from "@/lib/auth/profile";
import { getLeague, type LeagueRow } from "@/lib/league/data";
import {
  LEAGUE_DAILY_PER_CORRECT,
  LEAGUE_DUEL_FINISHED,
  LEAGUE_DUEL_WIN,
  LEAGUE_TEAM_FINISHED,
  LEAGUE_TEAM_WIN,
  LEAGUE_TIME_ZONE_LABEL,
} from "@/lib/league/settings";
import { profileRoutes } from "@/lib/profile/routes";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Weekly league" };

export default function LeaguePage() {
  return (
    <PageShell width="narrow">
      <ChallengeHeader
        title="Weekly league"
        description={`Points from this week's challenges. A new week starts on Monday at 00:00 ${LEAGUE_TIME_ZONE_LABEL}.`}
      />
      <Suspense fallback={<p className="mt-6 text-muted-foreground" role="status">Loading…</p>}>
        <League />
      </Suspense>
    </PageShell>
  );
}

function weekLabel(start: string): string {
  const d = new Date(`${start}T00:00:00Z`);
  const end = new Date(d);
  end.setUTCDate(end.getUTCDate() + 6);
  const f = (x: Date) => x.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  return `${f(d)} – ${f(end)}`;
}

async function League() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  let league;
  try {
    league = await getLeague(await createClient(), user.id, createAdminClient());
  } catch (error) {
    console.error("[league] failed", { error });
    return <Notice className="mt-6" tone="warning" title="The league could not be loaded">Please try again in a moment.</Notice>;
  }
  const meShown = league.me && league.top.some((r) => r.isMe);

  return (
    <>
      <section aria-label="Your place" className="surface mt-6 flex items-center gap-4 p-4 md:p-5">
        <span className="grid size-14 shrink-0 place-items-center rounded-full bg-gold-soft font-serif text-2xl font-semibold text-gold-strong tabular-nums">
          {league.me ? league.me.rank : "–"}
        </span>
        <div className="min-w-0">
          <p className="text-lg font-semibold">
            {league.me ? `You're ${ordinal(league.me.rank)} of ${league.total}` : "No points yet this week"}
          </p>
          <p className="text-[0.9375rem] text-muted-foreground">
            {league.me ? `${league.me.points} points · ${weekLabel(league.week.start)}` : "Play a challenge to join the table."}
          </p>
          {user.leagueHidden ? (
            <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
              <EyeOff aria-hidden className="size-4" />
              Others don&apos;t see you.{" "}
              <Link href={profileRoutes.league} className="underline underline-offset-2">
                Change
              </Link>
            </p>
          ) : null}
        </div>
      </section>

      <PageSection id="table" title="This week">
        {league.top.length > 0 ? (
          <ol className="surface divide-y divide-border">
            {league.top.map((r) => (
              <Row key={r.userId} row={r} />
            ))}
            {league.me && !meShown ? (
              <>
                <li aria-hidden className="px-4 py-1 text-center text-muted-foreground">
                  ⋯
                </li>
                <Row row={league.me} />
              </>
            ) : null}
          </ol>
        ) : (
          <p className="px-1 text-[0.9375rem] text-muted-foreground">No one has points yet this week. Be the first!</p>
        )}
      </PageSection>

      {league.winners.length > 0 ? (
        <PageSection id="winners" title="Last week's winners">
          <ol className="grid gap-2 sm:grid-cols-3">
            {league.winners.map((w) => (
              <li key={w.place} className="surface flex items-center gap-3 p-4 sm:flex-col sm:text-center">
                <Medal aria-hidden className={cn("size-6 shrink-0", w.place === 1 ? "text-gold-strong" : "text-muted-foreground")} />
                <Avatar url={w.avatarUrl} name={w.name} seed={w.userId} size={40} />
                <span className="min-w-0 flex-1">
                  <span className="sr-only">{ordinal(w.place)}: </span>
                  <span className="block truncate font-medium">
                    {w.name}
                    <CountryFlag code={w.country} className="ml-1.5 align-[-0.1em]" />
                  </span>
                  <span className="block text-sm text-muted-foreground">{w.points} points</span>
                </span>
              </li>
            ))}
          </ol>
        </PageSection>
      ) : null}

      <PageSection id="how" title="How points work">
        <ul className="list-disc space-y-1 pl-5 text-[0.9375rem] leading-relaxed text-foreground/90">
          <li>Daily challenge: {LEAGUE_DAILY_PER_CORRECT} per right answer.</li>
          <li>Speed round: your best score of the week.</li>
          <li>
            Duels: {LEAGUE_DUEL_FINISHED} for each one you finish, {LEAGUE_DUEL_WIN} more for a win.
          </li>
          <li>
            Team challenges: {LEAGUE_TEAM_FINISHED} for each one you play, {LEAGUE_TEAM_WIN} more if your team wins.
          </li>
        </ul>
      </PageSection>
    </>
  );
}

function Row({ row }: { row: LeagueRow }) {
  return (
    <li className={cn("flex min-h-14 items-center gap-3 px-4 py-2", row.isMe && "bg-secondary")}>
      <span className="w-8 shrink-0 text-center font-semibold text-muted-foreground tabular-nums">
        {row.rank === 1 ? <Crown aria-label="1st" className="mx-auto size-5 text-gold-strong" /> : row.rank}
      </span>
      <Avatar url={row.avatarUrl} name={row.name} seed={row.userId} size={36} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">
          {row.name}
          <CountryFlag code={row.country} className="ml-1.5 align-[-0.1em]" />
          {row.isMe ? <span className="ml-1 text-sm font-normal text-muted-foreground">(you)</span> : null}
        </span>
        {row.username ? <span className="block truncate text-sm text-muted-foreground">@{row.username}</span> : null}
      </span>
      <span className="font-semibold tabular-nums">{row.points}</span>
    </li>
  );
}

function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}
