import type { Metadata } from "next";

import { ProfileView } from "@/components/profile/profile-hub";
import { ProfileSubPage } from "@/components/profile/sub-page";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("profile.sections.settings") };

export default function ProfileSettingsPage() {
  return (
    <ProfileSubPage title={t("profile.sections.settings")} description={t("profile.details.groupSettings")}>
      <ProfileView group="settings" />
    </ProfileSubPage>
  );
}
