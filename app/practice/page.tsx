import { Dumbbell } from "lucide-react";
import type { Metadata } from "next";

import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = {
  title: "Practice",
};

export default function PracticePage() {
  return (
    <ComingSoon
      icon={Dumbbell}
      title="Practice"
      description="Daily review and flashcards, to keep what you have learned fresh."
    />
  );
}
