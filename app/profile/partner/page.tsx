import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { Notice } from "@/components/learning/notice";
import { PartnerView, type PartnerViewState } from "@/components/partner/partner-view";
import { ProfileSubPage } from "@/components/profile/sub-page";
import { getCurrentUser } from "@/lib/auth/profile";
import { friendsOverview } from "@/lib/friends/data";
import { partnerState } from "@/lib/partners/data";
import { createAdminClient, MISSING_SECRET_MESSAGE } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Study partner" };

export default function PartnerPage() {
  return (
    <ProfileSubPage title="Study partner" description="One friend who sees your week and can nudge you.">
      <Partner />
    </ProfileSubPage>
  );
}

async function Partner() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const db = createAdminClient();
  if (!db) return <Notice tone="warning">{MISSING_SECRET_MESSAGE}</Notice>;
  const state = await partnerState(db, user.id);
  let view: PartnerViewState;
  if (state.kind === "none") {
    const { friends } = await friendsOverview(db, user.id);
    view = { kind: "none", friends: friends.filter((f) => f.username) };
  } else if (state.kind === "partner") {
    view = {
      kind: "partner",
      id: state.id,
      person: state.person,
      mine: state.mine,
      theirs: state.theirs,
      canNudge: state.nextNudgeAt === null,
    };
  } else {
    view = state;
  }
  return <PartnerView state={view} />;
}
