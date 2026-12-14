"use client";

import { logOut } from "@/app/auth/actions";
import { clearOfflineData } from "@/lib/offline/sw-client";

/**
 * The sign-out form: forgets lessons saved on this device first, so the
 * next person using it starts clean. Pass the button as children.
 */
export function SignOutForm({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <form
      action={async () => {
        await clearOfflineData();
        await logOut();
      }}
      className={className}
    >
      {children}
    </form>
  );
}
