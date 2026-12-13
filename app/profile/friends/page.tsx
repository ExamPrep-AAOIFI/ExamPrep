import { Users } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import {
  AddFriendForm,
  BlockButton,
  CancelRequestButton,
  ChallengeLink,
  RemoveFriendButton,
  RequestAnswer,
  UnblockButton,
} from "@/components/friends/friend-buttons";
import { PersonRow } from "@/components/friends/person-row";
import { Notice } from "@/components/learning/notice";
import { ProfileSubPage } from "@/components/profile/sub-page";
import { PageSection } from "@/components/ui/page";
import { getCurrentUser } from "@/lib/auth/profile";
import { friendsOverview, type FriendsOverview } from "@/lib/friends/data";
import { createAdminClient, MISSING_SECRET_MESSAGE } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Friends" };

export default function FriendsPage() {
  return (
    <ProfileSubPage title="Friends" description="Add friends by username, then challenge them to a duel.">
      <Friends />
    </ProfileSubPage>
  );
}

async function Friends() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  // Other people's names and photos aren't readable through row-level
  // security, so the admin client reads them, scoped to this user's own
  // friendships and blocks.
  const db = createAdminClient();
  if (!db) return <Notice tone="warning">{MISSING_SECRET_MESSAGE}</Notice>;
  let data: FriendsOverview;
  try {
    data = await friendsOverview(db, user.id);
  } catch {
    return (
      <Notice tone="warning" title="Friends could not be loaded">
        Please try again in a moment.
      </Notice>
    );
  }

  return (
    <div>
      <AddFriendForm />

      {data.incoming.length > 0 ? (
        <PageSection id="requests" title={`Friend requests (${data.incoming.length})`}>
          <ul className="surface divide-y divide-border">
            {data.incoming.map((p) => (
              <PersonRow key={p.requestId} {...p}>
                <RequestAnswer requestId={p.requestId} />
              </PersonRow>
            ))}
          </ul>
        </PageSection>
      ) : null}

      <PageSection id="friends" title={`Your friends (${data.friends.length})`}>
        {data.friends.length === 0 ? (
          <div className="surface flex items-center gap-3 p-4 text-muted-foreground md:p-5">
            <Users aria-hidden className="size-5 shrink-0" />
            No friends yet. Add someone by their username above.
          </div>
        ) : (
          <ul className="surface divide-y divide-border">
            {data.friends.map((p) => (
              <PersonRow key={p.id} {...p}>
                <ChallengeLink username={p.username} name={p.name} />
                <RemoveFriendButton username={p.username} name={p.name} />
                <BlockButton username={p.username} name={p.name} compact />
              </PersonRow>
            ))}
          </ul>
        )}
      </PageSection>

      {data.outgoing.length > 0 ? (
        <PageSection id="sent" title="Requests you sent">
          <ul className="surface divide-y divide-border">
            {data.outgoing.map((p) => (
              <PersonRow key={p.requestId} {...p} details="Waiting">
                <CancelRequestButton requestId={p.requestId} />
              </PersonRow>
            ))}
          </ul>
        </PageSection>
      ) : null}

      {data.blocked.length > 0 ? (
        <PageSection id="blocked" title="Blocked">
          <ul className="surface divide-y divide-border">
            {data.blocked.map((p) => (
              <PersonRow key={p.id} {...p}>
                <UnblockButton username={p.username} />
              </PersonRow>
            ))}
          </ul>
        </PageSection>
      ) : null}
    </div>
  );
}
