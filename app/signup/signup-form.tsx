"use client";

import Link from "next/link";
import { LoginHelpLink } from "@/components/auth/login-help-link";
import { useActionState } from "react";

import { signUp, type AuthFormState } from "@/app/auth/actions";
import { Field } from "@/components/auth/field";
import { FormMessage } from "@/components/auth/form-message";
import { UsernameField } from "@/components/auth/username-field";
import { Button } from "@/components/ui/button";

export function SignupForm() {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(
    signUp,
    {},
  );

  if (state.success) {
    return (
      <div className="grid gap-6">
        <FormMessage type="success">
          <p className="font-medium">Check your email to confirm your account</p>
          <p className="mt-1 text-sm">
            If this email is new to StudyHub, we&apos;ve sent you a link. Open it
            on this device to finish signing up. It may take a minute; check
            your spam folder too.
          </p>
          <p className="mt-2 text-sm">
            Already have an account with this email? No new link is sent: log
            in, or use{" "}
            <Link href="/forgot-password" className="font-medium underline underline-offset-2">
              Forgot password
            </Link>
            .
          </p>
        </FormMessage>
        <Button asChild variant="outline" size="lg" className="h-12 w-full text-base">
          <Link href="/login">Go to log in</Link>
        </Button>
        <LoginHelpLink text="No email after a few minutes? Ask an admin" />
      </div>
    );
  }

  return (
    <form action={action} className="grid gap-5">
      {state.error ? <FormMessage type="error">{state.error}</FormMessage> : null}
      <Field
        id="name"
        name="name"
        label="Name"
        autoComplete="name"
        required
        maxLength={80}
        defaultValue={state.values?.name}
      />
      <UsernameField defaultValue={state.values?.username} />
      <Field
        id="email"
        name="email"
        type="email"
        label="Email"
        autoComplete="email"
        inputMode="email"
        autoCapitalize="none"
        spellCheck={false}
        required
        defaultValue={state.values?.email}
      />
      <Field
        id="password"
        name="password"
        type="password"
        label="Password"
        autoComplete="new-password"
        required
        minLength={8}
        hint="At least 8 characters."
      />
      <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={pending}>
        {pending ? "Creating your account…" : "Sign up"}
      </Button>
    </form>
  );
}
