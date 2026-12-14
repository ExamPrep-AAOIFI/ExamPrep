import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AvatarUpload } from "@/components/profile/avatar-upload";
import { CountryPicker } from "@/components/profile/country-picker";
import { ProfileSection } from "@/components/profile/profile-section";
import { ProfileSubPage } from "@/components/profile/sub-page";
import { getCurrentUser } from "@/lib/auth/profile";
import { t } from "@/lib/i18n";

import { DetailsForm } from "./details-form";

export const metadata: Metadata = { title: "Edit profile" };

export default function EditProfilePage() {
  return (
    <ProfileSubPage title="Edit profile" description="Your photo, name, username and country.">
      <Editor />
    </ProfileSubPage>
  );
}

async function Editor() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return (
    <div className="grid gap-6">
      <ProfileSection id="photo" title="Photo">
        <AvatarUpload userId={user.id} name={user.displayName} avatarUrl={user.avatarUrl} />
      </ProfileSection>
      <ProfileSection id="details" title="Name and username">
        <DetailsForm name={user.displayName} username={user.username ?? ""} />
      </ProfileSection>
      <ProfileSection id="country" title={t("country.label")}>
        <CountryPicker country={user.country} />
      </ProfileSection>
    </div>
  );
}
