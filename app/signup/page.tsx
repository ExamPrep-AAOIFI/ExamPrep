import type { Metadata } from "next";
import Link from "next/link";

import { AuthCard } from "@/components/auth/auth-card";
import { DISCLAIMER_SHORT } from "@/lib/legal";

import { SignupForm } from "./signup-form";

export const metadata: Metadata = {
  title: "Sign up",
};

export default function SignupPage() {
  return (
    <AuthCard
      title="Create your account"
      description="Start revising for the CPSS exam."
      footer={
        <p>
          Already have an account?{" "}
          <Link href="/login" className="inline-flex min-h-11 items-center font-medium underline underline-offset-4">
            Log in
          </Link>
        </p>
      }
    >
      <SignupForm />
      <p className="mt-6 text-sm leading-relaxed text-muted-foreground">
        {DISCLAIMER_SHORT}{" "}
        <Link href="/disclaimer" className="font-medium text-primary underline underline-offset-4">
          Read the disclaimer
        </Link>
      </p>
    </AuthCard>
  );
}
