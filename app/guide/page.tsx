import type { Metadata } from "next";

import { GuideView } from "@/components/welcome/guide-view";

export const metadata: Metadata = {
  title: "A quick tour",
  description: "What StudyHub does, in five short screens.",
};

/** The welcome guide on its own (from Help, or shared with a friend). */
export default function GuidePage() {
  return (
    <main className="mx-auto flex min-h-[calc(100dvh-4rem)] w-full max-w-md flex-col px-4 pt-6 pb-10 sm:px-6">
      <GuideView />
    </main>
  );
}
