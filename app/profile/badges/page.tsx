import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { BadgeGrid } from "@/components/badges/badge-grid";
import { ProfileSubPage } from "@/components/profile/sub-page";
import { getCurrentUser } from "@/lib/auth/profile";
import { checkBadges, myBadges } from "@/lib/badges/check";
import { BADGES } from "@/lib/badges/settings";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Badges" };

export default function BadgesPage() {
  return (
    <ProfileSubPage title="Badges" description="Earned as you learn, practise and play.">
      <Badges />
    </ProfileSubPage>
  );
}

async function Badges() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  // Check the rules first, so the page is never behind.
  const admin = createAdminClient();
  if (admin) await checkBadges(admin, user.id, user.timeZone).catch(() => undefined);
  const earned = await myBadges(await createClient(), user.id);
  return (
    <div className="grid gap-4">
      <p className="px-1 text-[0.9375rem] text-muted-foreground">
        {earned.length} of {BADGES.length} earned
      </p>
      <BadgeGrid earned={earned} all />
    </div>
  );
}
