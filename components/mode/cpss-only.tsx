import { GraduationCap } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { IconTile } from "@/components/ui/list-row";
import { profileRoutes } from "@/lib/profile/routes";

/** Shown in normal mode on pages that belong to CPSS mode (Practice, Challenge). */
export function CpssOnly({ what }: { what: string }) {
  return (
    <div className="surface mt-10 flex flex-col items-start gap-4 p-4 md:p-5">
      <IconTile tone="gold" size="lg">
        <GraduationCap />
      </IconTile>
      <div>
        <h2 className="text-xl font-semibold">{what} is part of CPSS mode</h2>
        <p className="mt-1 text-muted-foreground">
          CPSS mode adds themed modules, quizzes, practice, mock exams, challenges and a study plan to your exam date.
          You can switch any time in Profile → Goal.
        </p>
      </div>
      <Button asChild size="lg">
        <Link href={profileRoutes.goal}>Switch to CPSS mode</Link>
      </Button>
    </div>
  );
}
