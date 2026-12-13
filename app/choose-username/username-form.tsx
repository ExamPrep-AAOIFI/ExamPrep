"use client";

import { useActionState } from "react";

import { saveUsername, type UsernameFormState } from "@/app/auth/username-actions";
import { FormMessage } from "@/components/auth/form-message";
import { UsernameField } from "@/components/auth/username-field";
import { Button } from "@/components/ui/button";

export function UsernameForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<UsernameFormState, FormData>(
    saveUsername,
    {},
  );
  return (
    <form action={action} className="grid gap-5">
      {state.error ? <FormMessage type="error">{state.error}</FormMessage> : null}
      <input type="hidden" name="next" value={next} />
      <UsernameField defaultValue={state.value} autoFocus />
      <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={pending}>
        {pending ? "Saving…" : "Continue"}
      </Button>
    </form>
  );
}
