import type { Metadata } from "next";
import Link from "next/link";

import { AuthCard } from "@/components/auth/auth-card";

import { LoginHelpForm } from "./login-help-form";

export const metadata: Metadata = { title: "Can't log in?" };

export default function LoginHelpPage() {
  return (
    <AuthCard
      title="Can't log in?"
      description="Tried “Forgot your password?” and still stuck? Tell us, and an admin will help you by hand."
      footer={
        <p>
          <Link href="/forgot-password" className="inline-flex min-h-11 items-center font-medium underline underline-offset-4">
            Reset my password instead
          </Link>
        </p>
      }
    >
      <LoginHelpForm />
    </AuthCard>
  );
}
