"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState, useState, useTransition } from "react";

import { logIn, resendConfirmation, type AuthFormState } from "@/app/auth/actions";
import { Field } from "@/components/auth/field";
import { FormMessage } from "@/components/auth/form-message";
import { Button } from "@/components/ui/button";
import { LOGIN_NOTICES } from "@/lib/auth/errors";

export function LoginForm() {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(
    logIn,
    {},
  );
  const searchParams = useSearchParams();
  const errorCode = searchParams.get("error");
  const notice = errorCode ? LOGIN_NOTICES[errorCode] : undefined;
  const [resent, setResent] = useState<{ ok: boolean; message: string } | null>(null);
  const [resending, startResend] = useTransition();

  return (
    <form action={action} className="grid gap-5">
      {state.error ? (
        <FormMessage type="error">{state.error}</FormMessage>
      ) : notice ? (
        <FormMessage type="info">{notice}</FormMessage>
      ) : null}
      {state.needsConfirm && state.values?.email ? (
        <div className="grid gap-2">
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="h-12 w-full text-base"
            disabled={resending}
            onClick={() => startResend(async () => setResent(await resendConfirmation(state.values?.email ?? "")))}
          >
            {resending ? "Sending…" : "Send the confirmation link again"}
          </Button>
          {resent ? <FormMessage type={resent.ok ? "success" : "error"}>{resent.message}</FormMessage> : null}
        </div>
      ) : null}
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
        autoComplete="current-password"
        required
      />
      <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={pending}>
        {pending ? "Logging in…" : "Log in"}
      </Button>
      <Link
        href="/forgot-password"
        className="-mt-1 inline-flex min-h-11 items-center justify-center text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        Forgot your password?
      </Link>
      <Link
        href="/login-help"
        className="-mt-4 inline-flex min-h-11 items-center justify-center text-sm text-muted-foreground underline-offset-4 hover:underline"
      >
        Can&apos;t log in at all? Ask an admin for help
      </Link>
    </form>
  );
}
