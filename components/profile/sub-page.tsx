import { Suspense } from "react";

import { BackLink } from "@/components/study/back-link";
import { PageShell } from "@/components/ui/page";

/**
 * A Profile sub-page: back to Profile, a title and one grey line, then the
 * content. The header is static; put per-user content (which reads the
 * login cookies) in `children`, which streams in inside <Suspense>.
 */
export function ProfileSubPage({
  title,
  description,
  back = { href: "/profile", label: "Profile" },
  children,
}: {
  title: string;
  description?: React.ReactNode;
  back?: { href: string; label: string };
  children: React.ReactNode;
}) {
  return (
    <PageShell width="narrow">
      <BackLink href={back.href}>{back.label}</BackLink>
      <h1 className="mt-3 text-[1.75rem] leading-tight font-semibold tracking-tight md:text-[2rem]">{title}</h1>
      {description ? <p className="mt-1.5 text-[0.9375rem] text-muted-foreground">{description}</p> : null}
      <div className="mt-6">
        <Suspense
          fallback={
            <p className="text-base text-muted-foreground" role="status">
              Loading…
            </p>
          }
        >
          {children}
        </Suspense>
      </div>
    </PageShell>
  );
}
