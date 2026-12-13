import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AvatarUpload } from "@/components/profile/avatar-upload";
import { ProfileSection } from "@/components/profile/profile-section";
import { BackLink } from "@/components/study/back-link";
import { getCurrentUser } from "@/lib/auth/profile";

import { DetailsForm } from "./details-form";

export const metadata: Metadata = { title: "Edit profile" };

export default function EditProfilePage() {
  return (
    <main className="mx-auto w-full max-w-xl flex-1 animate-fade-in px-4 pt-6 pb-20 sm:px-6 md:pt-10">
      <BackLink href="/profile">Profile</BackLink>
      <h1 className="mt-4 text-[2rem] leading-tight font-semibold tracking-tight">Edit profile</h1>
      <Suspense fallback={<p className="mt-6 text-muted-foreground">Loading…</p>}>
        <Editor />
      </Suspense>
    </main>
  );
}

async function Editor() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return (
    <div className="mt-6 grid gap-6">
      <ProfileSection id="photo" title="Photo">
        <AvatarUpload userId={user.id} name={user.displayName} avatarUrl={user.avatarUrl} />
      </ProfileSection>
      <ProfileSection id="details" title="Name and username">
        <DetailsForm name={user.displayName} username={user.username ?? ""} />
      </ProfileSection>
    </div>
  );
}
