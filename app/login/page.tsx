import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AuthCard } from "@/components/auth/auth-card";

import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Log in · CPSS Prep",
};

export default function LoginPage() {
  return (
    <AuthCard
      title="Log in"
      description="Welcome back. Pick up where you left off."
      footer={
        <p>
          New here?{" "}
          <Link href="/signup" className="inline-flex min-h-11 items-center font-medium underline underline-offset-4">
            Sign up
          </Link>
        </p>
      }
    >
      {/* The form reads ?error= from the URL, which is only known per request. */}
      <Suspense fallback={<div className="h-64" aria-hidden />}>
        <LoginForm />
      </Suspense>
    </AuthCard>
  );
}
