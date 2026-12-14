import type { Metadata } from "next";

import { ProfileView } from "@/components/profile/profile-hub";
import { ProfileSubPage } from "@/components/profile/sub-page";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("profile.sections.help") };

export default function ProfileSupportPage() {
  return (
    <ProfileSubPage title={t("profile.sections.help")} description={t("profile.details.groupSupport")}>
      <ProfileView group="support" />
    </ProfileSubPage>
  );
}
