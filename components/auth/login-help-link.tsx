import { LifeBuoy } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/utils";

/**
 * The way out for anyone stuck before logging in (no email, wrong
 * password, locked out): it opens /login-help, where they can ask an admin.
 */
export function LoginHelpLink({ text = "Can't log in? Ask an admin for help", className }: { text?: string; className?: string }) {
  return (
    <Link
      href="/login-help"
      className={cn(
        "glass flex min-h-12 items-center justify-center gap-2 rounded-full px-4 text-sm font-medium text-foreground underline-offset-4 hover:underline",
        className,
      )}
    >
      <LifeBuoy aria-hidden className="size-4 text-primary" />
      {text}
    </Link>
  );
}
