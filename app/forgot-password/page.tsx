import type { Metadata } from "next";
import { LoginHelpLink } from "@/components/auth/login-help-link";
import Link from "next/link";
import { Suspense } from "react";

import { AuthCard } from "@/components/auth/auth-card";

import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <AuthCard
      title="Forgot your password?"
      description="Enter your email and we'll send you a link to set a new one."
      footer={
        <p>
          Remembered it?{" "}
          <Link href="/login" className="inline-flex min-h-11 items-center font-medium underline underline-offset-4">
            Log in
          </Link>
        </p>
      }
    >
      <Suspense fallback={<div className="h-40" aria-hidden />}>
        <ForgotForm />
      </Suspense>
      <LoginHelpLink className="mt-4" text="No reset email? Ask an admin for help" />
    </AuthCard>
  );
}
