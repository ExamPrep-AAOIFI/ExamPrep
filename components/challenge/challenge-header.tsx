import { BackLink } from "@/components/study/back-link";
import { challengeRoutes } from "@/lib/challenge/routes";

/** Back to Challenge, a title and one grey line. */
export function ChallengeHeader({ title, description }: { title: string; description: string }) {
  return (
    <>
      <BackLink href={challengeRoutes.home}>Challenge</BackLink>
      <h1 className="mt-3 text-[1.75rem] leading-tight font-semibold tracking-tight md:text-[2rem]">{title}</h1>
      <p className="mt-1.5 text-[0.9375rem] text-muted-foreground">{description}</p>
    </>
  );
}
