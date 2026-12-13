import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { ProfileSubPage } from "@/components/profile/sub-page";
import { PushSettings } from "@/components/profile/push-settings";
import { getCurrentUser } from "@/lib/auth/profile";

export const metadata: Metadata = { title: "Notifications" };

export default function NotificationSettingsPage() {
  return (
    <ProfileSubPage title="Notifications" description="Invites, results and reminders on your phone or computer.">
      <Settings />
    </ProfileSubPage>
  );
}

async function Settings() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return <PushSettings prefs={user.pushPrefs} publicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() || null} />;
}
