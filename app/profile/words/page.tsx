import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { WordBank } from "@/components/profile/word-bank";
import { ProfileSubPage } from "@/components/profile/sub-page";
import { getCurrentUser } from "@/lib/auth/profile";
import { getWordBank } from "@/lib/profile/words";

export const metadata: Metadata = { title: "Word bank" };

export default function WordsPage() {
  return (
    <ProfileSubPage title="Word bank" description="Words you marked Understood in lessons. They are also in your flashcards.">
      <Words />
    </ProfileSubPage>
  );
}

async function Words() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return <WordBank words={await getWordBank(user)} />;
}
