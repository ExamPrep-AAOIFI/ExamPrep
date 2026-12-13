import { Trophy } from "lucide-react";
import type { Metadata } from "next";

import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = {
  title: "Challenge",
};

export default function ChallengePage() {
  return (
    <ComingSoon
      icon={Trophy}
      title="Challenge"
      description="Challenges with friends and teams, to test each other on the standards."
    />
  );
}
