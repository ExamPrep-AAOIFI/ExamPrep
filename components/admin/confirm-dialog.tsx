"use client";

import { LoaderCircle } from "lucide-react";
import { useId, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

import { textareaClass } from "./admin-ui";

type Result = { ok: true } | { ok: false; error: string };

/**
 * A button that asks "Are you sure?" before running an admin action, with
 * an optional required reason. Shows the server's error in the dialog.
 */
export function ConfirmDialog({
  trigger,
  title,
  description,
  confirmLabel,
  destructive = false,
  reason,
  onConfirm,
  disabled = false,
}: {
  trigger: React.ReactNode;
  title: string;
  description: React.ReactNode;
  confirmLabel: string;
  destructive?: boolean;
  /** Ask for a reason (required, 3–500 characters). */
  reason?: { label: string; placeholder?: string };
  onConfirm: (reason: string) => Promise<Result>;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const id = useId();

  const confirm = () => {
    setError(null);
    if (reason && text.trim().length < 3) {
      setError("Please give a reason (at least 3 characters).");
      return;
    }
    startTransition(async () => {
      const result = await onConfirm(text.trim());
      if (result.ok) {
        setOpen(false);
        setText("");
      } else {
        setError(result.error);
      }
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        setOpen(next);
        if (!next) setError(null);
      }}
    >
      <DialogTrigger asChild disabled={disabled}>
        {trigger}
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
        {reason ? (
          <div className="mt-4 grid gap-1.5">
            <label htmlFor={`${id}-reason`} className="text-sm font-medium text-heading">
              {reason.label}
            </label>
            <textarea
              id={`${id}-reason`}
              rows={3}
              maxLength={500}
              value={text}
              placeholder={reason.placeholder}
              onChange={(e) => setText(e.target.value)}
              className={textareaClass}
            />
          </div>
        ) : null}
        {error ? (
          <p role="alert" className="mt-3 text-sm font-medium text-invalid-strong">
            {error}
          </p>
        ) : null}
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>
            Cancel
          </Button>
          <Button variant={destructive ? "destructive" : "default"} onClick={confirm} disabled={pending}>
            {pending ? <LoaderCircle aria-hidden className="animate-spin" /> : null}
            {confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
