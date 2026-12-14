import { Pencil } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import type { Role } from "@/lib/auth/profile-types";

import { Avatar } from "./avatar";

const ROLE_BADGES: Partial<Record<Role, string>> = {
  reviewer: "Reviewer",
  admin: "Admin",
};

/** Photo, name, @username, role badge (reviewers and admins) and Edit. The email is under Account. */
export function ProfileHeader({
  id,
  name,
  username,
  avatarUrl,
  role,
}: {
  id: string;
  name: string;
  username: string | null;
  avatarUrl: string | null;
  role: Role;
}) {
  const badge = ROLE_BADGES[role];
  return (
    <header className="flex flex-col items-center gap-4 text-center sm:flex-row sm:items-center sm:text-left">
      <Avatar url={avatarUrl} name={name} seed={id} size={88} />
      <div className="min-w-0 flex-1">
        <p className="mb-1.5 text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">
          Your profile
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
          <h1 className="text-[2.25rem] leading-[1.1] font-normal tracking-tight text-heading [overflow-wrap:anywhere] md:text-[2.5rem]">
            {name}
          </h1>
          {badge ? (
            <span className="rounded-full border border-gold bg-gold-soft px-2.5 py-0.5 text-xs font-semibold text-gold-strong">
              {badge}
            </span>
          ) : null}
        </div>
        {username ? <p className="mt-0.5 text-lg text-muted-foreground">@{username}</p> : null}
      </div>
      <Button asChild variant="outline" size="default" className="shrink-0">
        <Link href="/profile/edit">
          <Pencil aria-hidden />
          Edit profile
        </Link>
      </Button>
    </header>
  );
}
