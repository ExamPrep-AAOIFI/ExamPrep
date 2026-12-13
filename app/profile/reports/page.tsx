import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { ReportsSection } from "@/components/profile/reports-section";
import { ProfileSubPage } from "@/components/profile/sub-page";
import { getCurrentUser } from "@/lib/auth/profile";
import { getMyReports } from "@/lib/profile/data";

export const metadata: Metadata = { title: "My reports" };

export default function MyReportsPage() {
  return (
    <ProfileSubPage title="My reports" description="Problems you reported in lessons, and what we did about them.">
      <Reports />
    </ProfileSubPage>
  );
}

async function Reports() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return <ReportsSection reports={await getMyReports(user)} />;
}
