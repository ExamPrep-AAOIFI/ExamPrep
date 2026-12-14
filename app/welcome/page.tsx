import type { Metadata } from "next";

import { WelcomeFlow } from "@/components/welcome/welcome-flow";
import { getStandards } from "@/lib/content/load";
import { inPathwayOrder } from "@/lib/content/pathway";
import { routes } from "@/lib/content/routes";

export const metadata: Metadata = {
  title: "Welcome",
  description: "Learn AAOIFI's Shari'ah Standards in clear lessons, and prepare for the CPSS exam.",
};

/** First visit (signed out): welcome, guide, a few questions, then sign up. */
export default function WelcomePage() {
  const first = inPathwayOrder(getStandards())[0];
  return (
    <main className="mx-auto flex min-h-[calc(100dvh-4rem)] w-full max-w-md flex-col px-4 pt-6 pb-10 sm:px-6">
      <WelcomeFlow sampleHref={first ? routes.lesson(first.slug, 1) : null} />
    </main>
  );
}
