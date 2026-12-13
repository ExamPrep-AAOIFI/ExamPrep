import type { Metadata } from "next";
import Link from "next/link";

import { AuthCard } from "@/components/auth/auth-card";

import { SignupForm } from "./signup-form";

export const metadata: Metadata = {
  title: "Sign up · CPSS Prep",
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
    </AuthCard>
  );
}
