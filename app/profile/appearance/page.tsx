import type { Metadata } from "next";

import { AppearanceSettings } from "@/components/appearance/appearance-settings";
import { ProfileSubPage } from "@/components/profile/sub-page";

export const metadata: Metadata = { title: "Appearance" };

/** Theme and text size live on the device (localStorage), so nothing to load. */
export default function AppearancePage() {
  return (
    <ProfileSubPage title="Appearance" description="Saved on this device as soon as you choose.">
      <div className="surface p-4 md:p-5">
        <AppearanceSettings idPrefix="profile" />
      </div>
    </ProfileSubPage>
  );
}
