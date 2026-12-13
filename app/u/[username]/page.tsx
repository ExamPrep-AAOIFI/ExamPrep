import { Award, Flame, GraduationCap, Lock, PencilLine, Shield } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { BadgeGrid } from "@/components/badges/badge-grid";
import {
  BlockButton,
  ChallengeLink,
  ProfileFriendButton,
  RemoveFriendButton,
  UnblockButton,
} from "@/components/friends/friend-buttons";
import { Notice } from "@/components/learning/notice";
import { Avatar } from "@/components/profile/avatar";
import { Button } from "@/components/ui/button";
import { PageSection, PageShell } from "@/components/ui/page";
import { getCurrentUser } from "@/lib/auth/profile";
import { PROFILE_VISIBILITY_LABELS } from "@/lib/auth/profile-types";
import { certificateRoutes } from "@/lib/certificates/routes";
import { formatCertificateDate } from "@/lib/certificates/settings";
import { flagEmoji } from "@/lib/profile/country";
import { getPublicProfile, type PublicProfile } from "@/lib/profile/public";
import { profileRoutes } from "@/lib/profile/routes";
import { getSupabaseEnv } from "@/lib/supabase/env";

type Props = PageProps<"/u/[username]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params;
  return { title: `@${decodeURIComponent(username)}`, robots: { index: false } };
}

/*
 * A student's public profile. What it shows depends on their privacy
 * setting and blocks, applied in the database (public_profile()) before
 * anything is read; otherwise "This profile is private".
 */
export default function PublicProfilePage({ params }: Props) {
  return (
    <PageShell width="narrow">
      <Suspense fallback={<p className="text-muted-foreground" role="status">Loading…</p>}>
        <Profile params={params} />
      </Suspense>
    </PageShell>
  );
}

async function Profile({ params }: Pick<Props, "params">) {
  const viewer = await getCurrentUser();
  const { username: raw } = await params;
  const username = decodeURIComponent(raw).replace(/^@/, "");
  if (!getSupabaseEnv()) return <Notice tone="warning">Supabase is not set up yet.</Notice>;

  let profile: PublicProfile | null;
  try {
    profile = await getPublicProfile(username);
  } catch {
    return (
      <Notice tone="warning" title="This profile could not be loaded">
        Please try again in a moment.
      </Notice>
    );
  }
  if (!profile) notFound();
  const signedIn = Boolean(viewer);

  if (!profile.visible) {
    return (
      <div className="surface grid justify-items-center gap-3 px-4 py-10 text-center md:px-5">
        <span className="flex size-14 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <Lock aria-hidden className="size-6" />
        </span>
        <h1 className="text-2xl font-semibold tracking-tight">This profile is private</h1>
        <p className="max-w-sm text-muted-foreground">@{username} has chosen who can see their profile.</p>
        {profile.blockedByMe ? (
          <div className="grid justify-items-center gap-2">
            <p className="text-sm text-muted-foreground">You blocked this person.</p>
            <UnblockButton username={username} />
          </div>
        ) : signedIn && profile.relation !== "friends" ? (
          <ProfileFriendButton username={username} relation={profile.relation === "self" ? "none" : profile.relation} />
        ) : !signedIn ? (
          <Button asChild variant="outline" size="lg">
            <Link href="/login">Log in</Link>
          </Button>
        ) : null}
      </div>
    );
  }

  const self = profile.relation === "self";
  const flag = flagEmoji(profile.country);

  return (
    <div className="animate-fade-in">
      <header className="flex flex-col items-center gap-3 text-center sm:flex-row sm:items-center sm:text-left">
        <Avatar url={profile.avatarUrl} name={profile.name} seed={profile.username} size={88} />
        <div className="min-w-0">
          <h1 className="text-[1.75rem] leading-tight font-semibold tracking-tight break-words">
            {profile.name}
            {flag ? (
              <span role="img" aria-label={`Country: ${profile.country}`} title={profile.country ?? undefined} className="ml-2 align-middle text-2xl">
                {flag}
              </span>
            ) : null}
          </h1>
          <p className="text-muted-foreground">@{profile.username}</p>
        </div>
      </header>

      {self ? (
        <div className="mt-5 grid gap-3">
          <p className="text-center text-sm text-muted-foreground sm:text-left">
            This is how others see your profile. Visible to:{" "}
            <span className="font-medium text-heading">{PROFILE_VISIBILITY_LABELS[viewer!.profileVisibility].label}</span>.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button asChild variant="outline" size="lg">
              <Link href={profileRoutes.edit}>
                <PencilLine aria-hidden />
                Edit profile
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href={profileRoutes.privacy}>
                <Shield aria-hidden />
                Privacy
              </Link>
            </Button>
          </div>
        </div>
      ) : signedIn ? (
        <div className="mt-5 flex flex-wrap items-start justify-center gap-2 sm:justify-start">
          <ProfileFriendButton username={profile.username} relation={profile.relation === "self" ? "none" : profile.relation} />
          {profile.relation === "friends" ? (
            <>
              <ChallengeLink username={profile.username} name={profile.name} />
              <RemoveFriendButton username={profile.username} name={profile.name} />
            </>
          ) : null}
          <BlockButton username={profile.username} name={profile.name} />
        </div>
      ) : null}

      <dl className="mt-8 grid grid-cols-2 gap-3">
        <div className="surface p-4">
          <dt className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <Flame aria-hidden className="size-4 text-gold-strong" />
            Current streak
          </dt>
          <dd className="mt-1 font-serif text-2xl font-semibold text-heading tabular-nums">
            {profile.streak == null ? "—" : `${profile.streak} ${profile.streak === 1 ? "day" : "days"}`}
          </dd>
        </div>
        <div className="surface p-4">
          <dt className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <GraduationCap aria-hidden className="size-4 text-primary" />
            Lessons passed
          </dt>
          <dd className="mt-1 font-serif text-2xl font-semibold text-heading tabular-nums">{profile.lessonsPassed}</dd>
        </div>
      </dl>

      {profile.certificate ? (
        <PageSection id="certificate" title="Certificate">
          <Link
            href={certificateRoutes.verify(profile.certificate.id)}
            className="surface group flex min-h-14 items-center gap-3 px-4 py-3 transition-colors hover:bg-secondary/40"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-gold-soft text-gold-strong">
              <Award aria-hidden className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium text-heading">StudyHub certificate of completion</span>
              <span className="block text-sm text-muted-foreground">
                {formatCertificateDate(profile.certificate.completedOn)} · Check it
              </span>
            </span>
          </Link>
        </PageSection>
      ) : null}

      <PageSection id="badges" title={`Badges (${profile.badges.length})`}>
        {profile.badges.length === 0 ? (
          <p className="surface p-4 text-muted-foreground">No badges yet.</p>
        ) : (
          <BadgeGrid earned={profile.badges} />
        )}
      </PageSection>
    </div>
  );
}
