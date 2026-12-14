import Link from "next/link";

import { Avatar } from "@/components/profile/avatar";
import { profileRoutes } from "@/lib/profile/routes";

/** A person in a list: photo, name and @username (links to their profile), and actions on the right. */
export function PersonRow({
  id,
  name,
  username,
  avatarUrl,
  details,
  children,
}: {
  id: string;
  name: string;
  username: string;
  avatarUrl: string | null;
  details?: string;
  children?: React.ReactNode;
}) {
  return (
    <li className="flex min-h-14 flex-wrap items-center gap-3 px-4 py-3">
      <Link href={profileRoutes.publicProfile(username)} className="flex min-w-0 flex-1 items-center gap-3 rounded-md">
        <Avatar url={avatarUrl} name={name} seed={id} size={40} />
        <span className="min-w-0">
          <span className="block truncate font-medium text-heading">{name}</span>
          <span className="block truncate text-sm text-muted-foreground">
            @{username}
            {details ? ` · ${details}` : ""}
          </span>
        </span>
      </Link>
      {children ? <div className="flex shrink-0 items-center gap-1">{children}</div> : null}
    </li>
  );
}
