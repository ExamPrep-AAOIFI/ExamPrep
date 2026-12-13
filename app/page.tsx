import Link from "next/link";
import { Suspense } from "react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getCurrentUser } from "@/lib/auth/profile";

export default function Home() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12 sm:px-6 md:px-8">
      <Card className="w-full max-w-md text-center md:max-w-lg md:gap-8 md:py-10">
        <CardHeader className="gap-3 md:px-10">
          <CardTitle className="text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
            CPSS Prep
          </CardTitle>
          <CardDescription className="text-base md:text-lg">
            Shari&apos;ah Standards, made easy to revise
          </CardDescription>
        </CardHeader>
        <CardContent className="md:px-10">
          {/* Who is signed in is only known per request, so it streams in. */}
          <Suspense fallback={<div className="h-12" aria-hidden />}>
            <AccountActions />
          </Suspense>
        </CardContent>
      </Card>
    </main>
  );
}

async function AccountActions() {
  const user = await getCurrentUser();

  if (user) {
    return (
      <div className="grid gap-4">
        <p className="text-lg font-medium [overflow-wrap:anywhere]">
          Hi, {user.displayName}
        </p>
        <Button asChild size="lg" className="h-12 w-full text-base">
          <Link href="/profile">Profile</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Button asChild size="lg" className="h-12 w-full text-base">
        <Link href="/login">Log in</Link>
      </Button>
      <Button asChild variant="outline" size="lg" className="h-12 w-full text-base">
        <Link href="/signup">Sign up</Link>
      </Button>
    </div>
  );
}
