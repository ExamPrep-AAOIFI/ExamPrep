import { RotateCcw } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";

/** Home, after a few days away: a 3-minute refresher of the last lesson instead of guilt. */
export function WelcomeBackCard({ title, refresherHref, lessonHref }: { title: string; refresherHref: string; lessonHref: string }) {
  return (
    <section aria-labelledby="welcome-back-heading" className="surface p-4 md:p-5">
      <h2 id="welcome-back-heading" className="text-xl font-normal text-heading">
        Welcome back
      </h2>
      <p className="mt-1 text-[0.9375rem] text-muted-foreground">
        Good to see you. Start with a 3-minute refresher of <span className="font-medium text-foreground">{title}</span>: its
        key points, then pick up where you left off.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <Button asChild size="lg">
          <Link href={refresherHref}>
            <RotateCcw aria-hidden />
            3-minute refresher
          </Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href={lessonHref}>Open the lesson</Link>
        </Button>
      </div>
    </section>
  );
}
