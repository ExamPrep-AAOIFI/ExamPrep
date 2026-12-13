import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { MarksSection } from "@/components/profile/marks-section";
import { ProfileSubPage } from "@/components/profile/sub-page";
import { getCurrentUser } from "@/lib/auth/profile";
import { getMarks } from "@/lib/profile/data";

export const metadata: Metadata = { title: "Bookmarks and notes" };

export default function BookmarksPage() {
  return (
    <ProfileSubPage title="Bookmarks and notes" description="Cards you saved and notes you wrote. Tap one to open it.">
      <Marks />
    </ProfileSubPage>
  );
}

async function Marks() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { bookmarks, notes } = await getMarks(user);
  return <MarksSection bookmarks={bookmarks} notes={notes} />;
}
