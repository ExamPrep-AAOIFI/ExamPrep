import type { Metadata } from "next";
import { Suspense } from "react";

import { ProfileView } from "@/components/profile/profile-hub";
import { PageShell } from "@/components/ui/page";
import { t } from "@/lib/i18n";

export const metadata: Metadata = {
  title: t("nav.profile"),
};

export default function ProfilePage() {
  return (
    <PageShell width="narrow">
      <Suspense
        fallback={
          <p className="text-base text-muted-foreground" role="status">
            {t("profile.loading")}
          </p>
        }
      >
        <ProfileView />
      </Suspense>
    </PageShell>
  );
}
