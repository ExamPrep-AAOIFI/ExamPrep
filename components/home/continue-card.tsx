import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Home's hero card: what to read next, with a big "Continue" pill. */
export function ContinueCard({
  eyebrow,
  title,
  detail,
  href,
  action = "Continue",
  className,
}: {
  eyebrow: string;
  title: React.ReactNode;
  detail?: React.ReactNode;
  href: string;
  action?: string;
  className?: string;
}) {
  return (
    <section aria-labelledby="continue-title" className={cn("surface surface-raised p-5 md:p-6", className)}>
      <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">{eyebrow}</p>
      <h2 id="continue-title" className="mt-2 text-[1.5rem] leading-tight font-normal text-heading [overflow-wrap:anywhere] md:text-[1.75rem]">
        {title}
      </h2>
      {detail ? <p className="mt-1.5 text-[0.9375rem] text-muted-foreground">{detail}</p> : null}
      <Button asChild size="lg" className="mt-5 w-full sm:w-auto">
        <Link href={href}>
          {action}
          <ArrowRight aria-hidden />
        </Link>
      </Button>
    </section>
  );
}
