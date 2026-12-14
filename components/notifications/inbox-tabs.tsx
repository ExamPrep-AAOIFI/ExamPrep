import { Bell, Mail, Megaphone } from "lucide-react";
import Link from "next/link";

import { profileRoutes } from "@/lib/profile/routes";
import { cn } from "@/lib/utils";

export type InboxTab = "notifications" | "messages" | "news";

const TABS: { id: InboxTab; href: string; label: string; icon: React.ReactNode }[] = [
  { id: "notifications", href: "/notifications", label: "Notifications", icon: <Bell aria-hidden className="size-4" /> },
  { id: "messages", href: profileRoutes.messages, label: "Messages", icon: <Mail aria-hidden className="size-4" /> },
  { id: "news", href: profileRoutes.whatsNew, label: "What's new", icon: <Megaphone aria-hidden className="size-4" /> },
];

/**
 * One inbox: the bell's notifications, your messages to the team and their
 * replies, and announcements, as three filters on one strip.
 */
export function InboxTabs({ active, className }: { active: InboxTab; className?: string }) {
  return (
    <nav aria-label="Inbox" className={cn("flex flex-wrap gap-2", className)}>
      {TABS.map((tab) => (
        <Link
          key={tab.id}
          href={tab.href}
          aria-current={tab.id === active ? "page" : undefined}
          className={cn(
            "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-[0.9375rem] font-medium transition-colors",
            tab.id === active
              ? "border-primary bg-secondary text-primary"
              : "border-border bg-card text-muted-foreground hover:text-foreground",
          )}
        >
          {tab.icon}
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
