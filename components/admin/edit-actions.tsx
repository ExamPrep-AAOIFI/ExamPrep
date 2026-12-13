"use client";

import { Check, LoaderCircle, RefreshCw, X } from "lucide-react";
import { useState, useTransition } from "react";

import { approveEdit, checkEditAgain, rejectEdit, type EditActionResult } from "@/app/admin/edits/actions";
import { Button } from "@/components/ui/button";

import { ConfirmDialog } from "./confirm-dialog";

/**
 * Approve / Reject (admins) and Check again (staff) for one edit. The
 * server checks the role and the self-approval rule again.
 */
export function EditActions({
  id,
  canApprove,
  canReject,
  decideBlocked,
  open,
}: {
  id: string;
  /** Admin and the edit is waiting. */
  canApprove: boolean;
  /** Admin and the edit is still open (waiting, approved or conflict). */
  canReject: boolean;
  /** Why this admin can't approve (their own edit, self-approval off). */
  decideBlocked: string | null;
  /** Still open on GitHub (waiting, approved or conflict). */
  open: boolean;
}) {
  const [result, setResult] = useState<EditActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const run = (fn: () => Promise<EditActionResult>) =>
    startTransition(async () => {
      setResult(null);
      setResult(await fn());
    });

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        {canApprove ? (
          <Button
            type="button"
            className="min-h-11"
            disabled={pending || Boolean(decideBlocked)}
            onClick={() => run(() => approveEdit(id))}
          >
            <Check aria-hidden />
            Approve and merge
          </Button>
        ) : null}
        {canReject ? (
          <ConfirmDialog
            title="Reject this edit?"
            description="The pull request is closed and the author is told why."
            confirmLabel="Reject"
            destructive
            reason={{ label: "Why (the author sees this)" }}
            trigger={
              <Button type="button" variant="outline" className="min-h-11" disabled={pending}>
                <X aria-hidden />
                Reject
              </Button>
            }
            onConfirm={async (reason) => {
              const r = await rejectEdit(id, reason);
              if (r.ok) setResult(r);
              return r.ok ? { ok: true } : r;
            }}
          />
        ) : null}
        {open ? (
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            disabled={pending}
            onClick={() => run(() => checkEditAgain(id))}
          >
            <RefreshCw aria-hidden />
            Check again
          </Button>
        ) : null}
      </div>
      {decideBlocked && canApprove ? <p className="text-sm text-muted-foreground">{decideBlocked}</p> : null}
      {pending ? (
        <p role="status" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
          <LoaderCircle aria-hidden className="size-4 animate-spin" />
          Talking to GitHub…
        </p>
      ) : result ? (
        result.ok ? (
          result.message ? (
            <p role="status" className="text-sm font-medium text-valid-strong">
              {result.message}
            </p>
          ) : null
        ) : (
          <p role="alert" className="text-sm font-medium text-invalid-strong">
            {result.error}
          </p>
        )
      ) : null}
    </div>
  );
}
