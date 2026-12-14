import type { Metadata } from "next";

import { ProfileView } from "@/components/profile/profile-hub";
import { ProfileSubPage } from "@/components/profile/sub-page";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("profile.sections.myLearning") };

export default function ProfileLearningPage() {
  return (
    <ProfileSubPage title={t("profile.sections.myLearning")} description={t("profile.details.groupLearning")}>
      <ProfileView group="learning" />
    </ProfileSubPage>
  );
}
