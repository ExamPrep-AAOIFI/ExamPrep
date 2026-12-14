import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { LanguageSettings } from "@/components/profile/language-settings";
import { ProfileSubPage } from "@/components/profile/sub-page";
import { getCurrentUser } from "@/lib/auth/profile";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("language.title") };

export default function LanguagePage() {
  return (
    <ProfileSubPage title={t("language.title")} description={t("language.description")}>
      <Language />
    </ProfileSubPage>
  );
}

async function Language() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return <LanguageSettings language={user.language} />;
}
