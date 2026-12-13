import { LogOut, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { logOut } from "@/app/auth/actions";
import { AppearanceSettings } from "@/components/appearance/appearance-settings";
import { FormMessage } from "@/components/auth/form-message";
import { AboutSection } from "@/components/profile/about-section";
import { DailyGoalSection } from "@/components/profile/daily-goal-section";
import { DataSection } from "@/components/profile/data-section";
import { GoalSection } from "@/components/profile/goal-section";
import { MarksSection } from "@/components/profile/marks-section";
import { ProfileHeader } from "@/components/profile/profile-header";
import { ProfileListSection, ProfileSection } from "@/components/profile/profile-section";
import { ReportsSection } from "@/components/profile/reports-section";
import { QuickStats } from "@/components/profile/quick-stats";
import { Button } from "@/components/ui/button";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { PageShell } from "@/components/ui/page";
import { isAdminRole, isStaffRole } from "@/lib/admin/roles";
import { getCurrentUser } from "@/lib/auth/profile";
import { getProfileData } from "@/lib/profile/data";

export const metadata: Metadata = {
  title: "Profile",
};

export default function ProfilePage() {
  return (
    <PageShell width="narrow">
      <Suspense
        fallback={
          <p className="text-base text-muted-foreground" role="status">
            Loading your profile…
          </p>
        }
      >
        <Profile />
      </Suspense>
    </PageShell>
  );
}

async function Profile() {
  // Reads the login cookies, so this runs on every request. proxy.ts already
  // redirects signed-out visitors; this check is a second line of defence.
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const data = await getProfileData(user);

  return (
    <div className="grid gap-8">
      <ProfileHeader
        id={user.id}
        name={user.displayName}
        username={user.username}
        avatarUrl={user.avatarUrl}
        role={user.role}
        email={user.email}
      />

      {/* Reviewers and admins only (each admin page checks the role again). */}
      {isStaffRole(user.role) ? (
        <ListGroup label="Admin">
          <ListRow
            href="/admin"
            icon={<ShieldCheck />}
            tone="primary"
            title="Admin"
            details={
              isAdminRole(user.role)
                ? "Reports, users, announcements and activity log"
                : "Reports from students"
            }
          />
        </ListGroup>
      ) : null}

      {!user.hasProfile ? (
        <FormMessage type="info">
          Your profile hasn&apos;t been created yet, so some details are
          missing. (The profiles migration may not have been run.)
        </FormMessage>
      ) : null}

      <ProfileSection id="goal" title="My goal">
        <GoalSection goal={user.goal} examDate={user.examDate} today={data.today} />
      </ProfileSection>

      <ProfileSection id="daily-goal" title="Daily goal and streak">
        <DailyGoalSection goal={user.dailyGoalMinutes} streak={data.streak} />
      </ProfileSection>

      <ProfileSection id="stats" title="Quick stats">
        <QuickStats stats={data.stats} />
      </ProfileSection>

      <ProfileListSection id="bookmarks" title="Bookmarks and notes">
        <MarksSection bookmarks={data.bookmarks} notes={data.notes} />
      </ProfileListSection>

      <ProfileListSection
        id="my-reports"
        title="My reports"
        description="Problems you reported, and what we did about them."
      >
        <ReportsSection reports={data.reports} />
      </ProfileListSection>

      <ProfileSection id="appearance" title="Appearance" description="Saved on this device.">
        <AppearanceSettings idPrefix="profile" />
      </ProfileSection>

      <ProfileListSection id="about" title="About">
        <AboutSection />
      </ProfileListSection>

      <ProfileSection
        id="my-data"
        title="My data"
        description="Download everything we store about you, or delete your account."
      >
        <DataSection />
      </ProfileSection>

      <form action={logOut}>
        <Button type="submit" variant="outline" size="lg" className="w-full">
          <LogOut aria-hidden />
          Sign out
        </Button>
      </form>
    </div>
  );
}
