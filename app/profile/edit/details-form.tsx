"use client";

import { useActionState } from "react";

import { saveDetails, type DetailsState } from "@/app/profile/actions";
import { Field } from "@/components/auth/field";
import { FormMessage } from "@/components/auth/form-message";
import { UsernameField } from "@/components/auth/username-field";
import { Button } from "@/components/ui/button";

export function DetailsForm({ name, username }: { name: string; username: string }) {
  const [state, action, pending] = useActionState<DetailsState, FormData>(saveDetails, {});
  return (
    <form action={action} className="grid gap-5">
      {state.error ? <FormMessage type="error">{state.error}</FormMessage> : null}
      <Field id="name" name="name" label="Name" autoComplete="name" required maxLength={80} defaultValue={name} />
      <UsernameField defaultValue={username} />
      <Button type="submit" size="lg" className="h-12 text-base" disabled={pending}>
        {pending ? "Saving…" : "Save"}
      </Button>
    </form>
  );
}
