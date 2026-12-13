import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { Arabic } from "@/components/study/arabic";
import { Button } from "@/components/ui/button";
import { getLessons, getStandards } from "@/lib/content/load";
import { routes } from "@/lib/content/routes";
import { getCurrentUser } from "@/lib/auth/profile";

export default function Home() {
  const standards = getStandards();

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 animate-fade-in px-4 pt-12 pb-20 sm:px-6 md:pt-20">
      <section className="space-y-5">
        <p className="text-sm font-semibold tracking-[0.14em] text-primary uppercase">
          AAOIFI CPSS exam prep
        </p>
        <h1 className="text-[2.25rem] leading-[1.1] font-semibold tracking-tight md:text-5xl">
          Shari&apos;ah Standards, made clear.
        </h1>
        <p className="max-w-xl text-lg leading-relaxed text-muted-foreground">
          Short lessons in plain English, with clause references, worked
          examples and quick revision pages.
        </p>
      </section>

      <section aria-labelledby="standards-heading" className="mt-12">
        <h2 id="standards-heading" className="sr-only">
          Standards
        </h2>
        <ul className="grid gap-4">
          {standards.map((s) => (
            <li key={s.slug}>
              <Link
                href={routes.standard(s.slug)}
                className="group flex items-center gap-5 rounded-xl border border-border bg-card p-5 shadow-soft transition-[border-color,transform] duration-200 hover:-translate-y-px hover:border-primary/35 active:translate-y-0 md:p-6"
              >
                <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-primary font-serif text-lg font-semibold text-primary-foreground">
                  {s.label}
                </span>
                <span className="min-w-0 flex-1 space-y-1">
                  <span className="block font-serif text-xl leading-snug font-semibold text-heading">
                    {s.title}
                  </span>
                  {s.arabicTitle ? (
                    <Arabic className="block text-lg text-muted-foreground">
                      {s.arabicTitle}
                    </Arabic>
                  ) : null}
                  <span className="block text-sm text-muted-foreground">
                    {getLessons(s.slug).length} lessons
                  </span>
                </span>
                <ArrowRight
                  aria-hidden
                  className="size-5 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-primary"
                />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Your account" className="mt-12 border-t border-border pt-8">
        {/* Who is signed in is only known per request, so it streams in. */}
        <Suspense fallback={<div className="h-12" aria-hidden />}>
          <AccountActions />
        </Suspense>
      </section>
    </main>
  );
}

async function AccountActions() {
  const user = await getCurrentUser();

  if (user) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-lg font-medium [overflow-wrap:anywhere]">
          Hi, {user.displayName}
        </p>
        <Button asChild variant="outline" size="lg">
          <Link href="/profile">Profile</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-muted-foreground">Log in or create an account.</p>
      <div className="grid grid-cols-2 gap-3">
        <Button asChild size="lg">
          <Link href="/login">Log in</Link>
        </Button>
        <Button asChild variant="outline" size="lg">
          <Link href="/signup">Sign up</Link>
        </Button>
      </div>
    </div>
  );
}
