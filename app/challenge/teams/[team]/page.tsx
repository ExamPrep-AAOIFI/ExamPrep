import { Crown } from "lucide-react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import {
  ChallengeTeamForm,
  CopyLinkButton,
  InviteToTeamForm,
  LeaveTeamButton,
  RemoveMemberButton,
  TeamInviteAnswer,
} from "@/components/challenge/challenge-forms";
import { InviteListener } from "@/components/challenge/invite-listener";
import { Notice } from "@/components/learning/notice";
import { Avatar } from "@/components/profile/avatar";
import { BackLink } from "@/components/study/back-link";
import { PageSection, PageShell } from "@/components/ui/page";
import { getCurrentUser } from "@/lib/auth/profile";
import { getLessons, getStandards } from "@/lib/content/load";
import { challengeRoutes } from "@/lib/challenge/routes";
import { TEAM_MAX_MEMBERS, TEAM_MIN_MEMBERS } from "@/lib/challenge/settings";
import { getTeam } from "@/lib/challenge/teams";
import { createAdminClient, MISSING_SECRET_MESSAGE } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Team" };

export default function TeamPage({ params }: PageProps<"/challenge/teams/[team]">) {
  return (
    <PageShell width="narrow">
      <BackLink href={challengeRoutes.teams}>Teams</BackLink>
      <Suspense fallback={<p className="mt-6 text-muted-foreground" role="status">Loading…</p>}>
        <Team params={params} />
      </Suspense>
    </PageShell>
  );
}

async function Team({ params }: { params: PageProps<"/challenge/teams/[team]">["params"] }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const db = createAdminClient();
  if (!db) return <Notice className="mt-6" tone="warning" title="Teams are not available">{MISSING_SECRET_MESSAGE}</Notice>;
  const { team: id } = await params;
  const team = await getTeam(db, user.id, id);
  if (!team) notFound();
  const full = team.members.length >= TEAM_MAX_MEMBERS;
  const standards = getStandards()
    .filter((s) => getLessons(s.slug).length > 0)
    .map((s) => ({ slug: s.slug, label: s.label, title: s.title }));

  return (
    <>
      <InviteListener userId={user.id} />
      <h1 className="mt-3 text-[2rem] leading-[1.1] font-normal tracking-tight text-heading md:text-[2.375rem]">{team.name}</h1>
      <p className="mt-1.5 text-[0.9375rem] text-muted-foreground">
        {team.memberCount} of {TEAM_MAX_MEMBERS} members
        {team.members.length > team.memberCount ? ` · ${team.members.length - team.memberCount} invited` : ""}
      </p>

      {team.myStatus === "invited" ? (
        <div className="surface mt-6 p-4 md:p-5">
          <p className="mb-4 text-[0.9375rem]">You&apos;ve been invited to join this team.</p>
          <TeamInviteAnswer teamId={team.id} />
        </div>
      ) : null}

      <PageSection id="members" title="Members">
        <ul className="surface divide-y divide-border">
          {team.members.map((m) => (
            <li key={m.userId} className="flex min-h-14 items-center gap-3 px-4 py-2">
              <Avatar url={m.avatarUrl} name={m.name} seed={m.userId} size={36} />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 truncate font-medium">
                  {m.name}
                  {m.isMe ? <span className="text-sm font-normal text-muted-foreground">(you)</span> : null}
                  {m.isCreator ? <Crown aria-label="Creator" className="size-3.5 shrink-0 text-gold-strong" /> : null}
                </span>
                <span className="block truncate text-sm text-muted-foreground">
                  {[m.username ? `@${m.username}` : null, m.isCreator ? "Creator" : m.status === "invited" ? "Invited" : "Member"]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
              {team.isCreator && !m.isMe ? (
                <RemoveMemberButton teamId={team.id} memberId={m.userId} name={m.name} invited={m.status === "invited"} />
              ) : null}
            </li>
          ))}
        </ul>
      </PageSection>

      {team.myStatus === "member" ? (
        <>
          <PageSection id="invite" title="Invite people">
            <div className="surface grid gap-5 p-4 md:p-5">
              {full ? (
                <p className="text-[0.9375rem] text-muted-foreground">The team is full ({TEAM_MAX_MEMBERS}, invites included).</p>
              ) : (
                <>
                  <InviteToTeamForm teamId={team.id} />
                  {team.inviteCode ? (
                    <div className="grid gap-2">
                      <p className="text-sm text-muted-foreground">Or share the invite link: anyone with it can join.</p>
                      <div>
                        <CopyLinkButton path={challengeRoutes.teamJoin(team.inviteCode)} />
                      </div>
                    </div>
                  ) : null}
                </>
              )}
            </div>
          </PageSection>

          {team.isCreator ? (
            <PageSection id="challenge" title="Challenge another team">
              <div className="surface p-4 md:p-5">
                {team.memberCount >= TEAM_MIN_MEMBERS ? (
                  <ChallengeTeamForm teamId={team.id} standards={standards} />
                ) : (
                  <p className="text-[0.9375rem] text-muted-foreground">
                    A team needs at least {TEAM_MIN_MEMBERS} members to play. Invite someone first.
                  </p>
                )}
              </div>
            </PageSection>
          ) : null}

          <PageSection id="leave" title="Leave">
            <LeaveTeamButton teamId={team.id} isCreator={team.isCreator} />
          </PageSection>
        </>
      ) : null}
    </>
  );
}
