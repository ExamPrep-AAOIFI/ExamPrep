import { BackLink } from "@/components/study/back-link";

/** Layout for the short legal pages (Disclaimer, Privacy, Terms). */
export function LegalPage({
  title,
  updated,
  children,
}: {
  title: string;
  updated?: string;
  children: React.ReactNode;
}) {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 animate-fade-in px-4 pt-6 pb-20 sm:px-6 md:pt-10">
      <BackLink href="/profile">Profile</BackLink>
      <h1 className="mt-4 text-[2rem] leading-tight font-semibold tracking-tight md:text-[2.5rem]">
        {title}
      </h1>
      {updated ? (
        <p className="mt-2 text-sm text-muted-foreground">Last updated {updated}</p>
      ) : null}
      <div className="mt-8 space-y-6 text-[1.0625rem] leading-[1.7] md:text-lg [&_h2]:mt-10 [&_h2]:text-[1.375rem] [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_ul]:space-y-2 [&_a]:font-medium [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4">
        {children}
      </div>
    </main>
  );
}
