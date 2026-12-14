"use client";

import { useState, useTransition } from "react";

import { confirmEmailFor, markLoginHelpDone, sendResetFor } from "@/app/admin/login-help/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** The buttons on one "Can't log in" request. */
export function LoginHelpActions({ id, confirmed, found }: { id: string; confirmed: boolean; found: boolean }) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [note, setNote] = useState("");
  const run = (work: () => Promise<{ ok: boolean; message: string }>) => start(async () => setResult(await work()));
  return (
    <div className="mt-4 grid gap-3">
      <div className="flex flex-wrap gap-2">
        {found && !confirmed ? (
          <Button size="sm" disabled={pending} onClick={() => run(() => confirmEmailFor(id))}>
            Confirm their email
          </Button>
        ) : null}
        {found ? (
          <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => sendResetFor(id))}>
            Send a password reset link
          </Button>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={`note-${id}`} className="sr-only">
          Note
        </label>
        <Input
          id={`note-${id}`}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={500}
          placeholder="Note for other admins (optional)"
          className="h-10 min-w-0 flex-1"
        />
        <Button size="sm" variant="secondary" disabled={pending} onClick={() => run(() => markLoginHelpDone(id, note))}>
          Mark done
        </Button>
      </div>
      {result ? (
        <p role="status" className={cn("text-sm", result.ok ? "text-valid-strong" : "text-invalid-strong")}>
          {result.message}
        </p>
      ) : null}
    </div>
  );
}
