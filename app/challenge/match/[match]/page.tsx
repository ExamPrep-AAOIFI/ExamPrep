import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { MatchRoom } from "@/components/challenge/match-room";
import { ActivityTracker } from "@/components/learning/activity-tracker";
import { Notice } from "@/components/learning/notice";
import { BackLink } from "@/components/study/back-link";
import { getCurrentUser } from "@/lib/auth/profile";
import { matchView } from "@/lib/challenge/live";
import { challengeRoutes } from "@/lib/challenge/routes";
import { createAdminClient, MISSING_SECRET_MESSAGE } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Live challenge" };

type Props = PageProps<"/challenge/match/[match]">;

export default function MatchPage({ params }: Props) {
  return (
    <main className="mx-auto flex min-h-[calc(100dvh-3.5rem)] w-full max-w-2xl flex-1 flex-col px-4 pt-6 pb-10 sm:px-6 md:pt-10">
      <Suspense fallback={<p className="text-muted-foreground" role="status">Loading…</p>}>
        <Match params={params} />
      </Suspense>
    </main>
  );
}

async function Match({ params }: Pick<Props, "params">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const db = createAdminClient();
  if (!db) return <Notice tone="warning" title="Live challenges are not set up">{MISSING_SECRET_MESSAGE}</Notice>;
  const { match: id } = await params;
  // Only a player in this match gets a view (others: not found).
  const view = await matchView(db, user.id, id);
  if (!view) notFound();
  return (
    <div className="flex flex-1 flex-col">
      {view.status === "live" ? <ActivityTracker /> : null}
      <BackLink href={challengeRoutes.home}>Challenge</BackLink>
      <div className="mt-4 flex flex-1 flex-col">
        <MatchRoom initial={view} userId={user.id} />
      </div>
    </div>
  );
}
