import { UserRound } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { PrivacySettings } from "@/components/profile/privacy-settings";
import { ProfileSubPage } from "@/components/profile/sub-page";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { PageSection } from "@/components/ui/page";
import { getCurrentUser } from "@/lib/auth/profile";
import { getMyCertificate } from "@/lib/certificates/data";
import { profileRoutes } from "@/lib/profile/routes";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <ProfileSubPage title="Privacy" description="Who sees your public profile.">
      <Privacy />
    </ProfileSubPage>
  );
}

async function Privacy() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const certificate = await getMyCertificate(await createClient(), user.id);
  return (
    <>
      <PrivacySettings
        visibility={user.profileVisibility}
        showCertificate={user.showCertificate}
        hasCertificate={Boolean(certificate && !certificate.revokedAt)}
      />
      {user.username ? (
        <PageSection id="see" title="Your public profile">
          <ListGroup>
            <ListRow
              href={profileRoutes.publicProfile(user.username)}
              icon={<UserRound />}
              title="See my profile"
              details={`/u/${user.username}`}
            />
          </ListGroup>
        </PageSection>
      ) : null}
    </>
  );
}
