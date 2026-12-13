import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { DataSection } from "@/components/profile/data-section";
import { PasswordForm } from "@/components/profile/password-form";
import { ProfileSection } from "@/components/profile/profile-section";
import { ProfileSubPage } from "@/components/profile/sub-page";
import { getCurrentUser } from "@/lib/auth/profile";

export const metadata: Metadata = { title: "Account" };

export default function AccountPage() {
  return (
    <ProfileSubPage title="Account" description="Your email, password and data.">
      <Account />
    </ProfileSubPage>
  );
}

async function Account() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return (
    <div className="grid gap-6">
      <ProfileSection id="email" title="Email">
        <p className="text-[1.0625rem] [overflow-wrap:anywhere]">{user.email}</p>
        <p className="mt-1 text-sm text-muted-foreground">You log in with this address.</p>
      </ProfileSection>
      <ProfileSection id="password" title="Change password">
        <PasswordForm email={user.email} />
      </ProfileSection>
      <ProfileSection
        id="my-data"
        title="My data"
        description="Download everything we store about you, or delete your account."
      >
        <DataSection />
      </ProfileSection>
    </div>
  );
}
