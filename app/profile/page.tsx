import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { logOut } from "@/app/auth/actions";
import { AppearanceSettings } from "@/components/appearance/appearance-settings";
import { FormMessage } from "@/components/auth/form-message";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getCurrentUser } from "@/lib/auth/profile";

export const metadata: Metadata = {
  title: "Profile",
};

export default function ProfilePage() {
  return (
    <main className="flex flex-1 flex-col items-center gap-6 px-4 py-12 sm:px-6 md:px-8">
      <Card className="w-full max-w-md md:max-w-lg md:py-10">
        <CardHeader className="gap-2 md:px-10">
          <CardTitle className="text-2xl font-bold tracking-tight md:text-3xl">
            Your profile
          </CardTitle>
          <CardDescription className="text-base">
            Your account details.
          </CardDescription>
        </CardHeader>
        <CardContent className="md:px-10">
          <Suspense
            fallback={
              <p className="text-base text-muted-foreground" role="status">
                Loading your profile…
              </p>
            }
          >
            <ProfileDetails />
          </Suspense>
        </CardContent>
      </Card>

      <Card
        aria-labelledby="appearance-heading"
        className="w-full max-w-md md:max-w-lg md:py-10"
        role="region"
      >
        <CardHeader className="gap-2 md:px-10">
          <CardTitle
            id="appearance-heading"
            className="text-2xl font-bold tracking-tight"
          >
            Appearance
          </CardTitle>
          <CardDescription className="text-base">
            Saved on this device.
          </CardDescription>
        </CardHeader>
        <CardContent className="md:px-10">
          <AppearanceSettings idPrefix="profile" />
        </CardContent>
      </Card>
    </main>
  );
}

const ROLE_LABELS = {
  student: "Student",
  reviewer: "Reviewer",
  admin: "Admin",
} as const;

async function ProfileDetails() {
  // Reads the login cookies, so this runs on every request. proxy.ts already
  // redirects signed-out visitors; this check is a second line of defence.
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  return (
    <div className="grid gap-6">
      {!user.hasProfile ? (
        <FormMessage type="info">
          Your profile hasn&apos;t been created yet, so some details are
          missing. (The profiles migration may not have been run.)
        </FormMessage>
      ) : null}

      <dl className="grid gap-4 text-base sm:grid-cols-[auto_1fr] sm:gap-x-6">
        <dt className="text-muted-foreground">Name</dt>
        <dd className="-mt-3 font-medium [overflow-wrap:anywhere] sm:mt-0">
          {user.displayName}
        </dd>
        <dt className="text-muted-foreground">Email</dt>
        <dd className="-mt-3 font-medium [overflow-wrap:anywhere] sm:mt-0">
          {user.email}
        </dd>
        <dt className="text-muted-foreground">Role</dt>
        <dd className="-mt-3 sm:mt-0">
          <span className="inline-flex rounded-full bg-secondary px-3 py-1 text-sm font-medium">
            {ROLE_LABELS[user.role]}
          </span>
        </dd>
      </dl>

      <div className="grid gap-3 sm:grid-cols-2">
        <Button asChild variant="outline" size="lg" className="h-12 text-base">
          <Link href="/">Home</Link>
        </Button>
        <form action={logOut}>
          <Button type="submit" size="lg" className="h-12 w-full text-base">
            Log out
          </Button>
        </form>
      </div>
    </div>
  );
}
