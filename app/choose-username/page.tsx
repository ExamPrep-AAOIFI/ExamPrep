import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { SignOutForm } from "@/components/offline/sign-out-form";
import { AuthCard } from "@/components/auth/auth-card";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/profile";

import { UsernameForm } from "./username-form";

export const metadata: Metadata = { title: "Choose your username" };

/** Shown to signed-in users who have no username yet (see the proxy). */
export default function ChooseUsernamePage({
  searchParams,
}: PageProps<"/choose-username">) {
  return (
    <AuthCard
      title="Choose your username"
      description="Pick a name for StudyHub. Others may see it in challenges later."
      footer={
        <SignOutForm>
          <Button type="submit" variant="link" className="min-h-11 px-0 text-base">
            Log out
          </Button>
        </SignOutForm>
      }
    >
      <Suspense fallback={<div className="h-40" aria-hidden />}>
        <Chooser searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}

async function Chooser({ searchParams }: Pick<PageProps<"/choose-username">, "searchParams">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const raw = (await searchParams).next;
  const next = typeof raw === "string" && raw.startsWith("/") && !raw.startsWith("//") ? raw : "/";
  if (user.username) redirect(next);
  return <UsernameForm next={next} />;
}
