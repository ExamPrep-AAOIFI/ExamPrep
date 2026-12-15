"use client";

import { Check, Copy, KeyRound, LoaderCircle, LogIn, Mail, MailCheck, TriangleAlert } from "lucide-react";
import { useState, useTransition } from "react";

import { markLoginHelpDone } from "@/app/admin/login-help/actions";
import { confirmUserEmail, makeAccountLink } from "@/app/admin/users/account-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LINK_WARNING, readyMessage } from "@/lib/admin/account-help-labels";
import { cn } from "@/lib/utils";

/*
 * Admin → Users: the account help tools. Links come from the server (admin
 * checked there) and are only shown and copied here; the app sends no email.
 */

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers, or the tap's permission was used up by an await.
    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

/** A small button that copies text and says "Copied" for a moment. */
export function CopyButton({
  text,
  label,
  className,
  size = "sm",
  variant = "outline",
}: {
  text: string;
  label: string;
  className?: string;
  size?: "sm" | "default";
  variant?: "outline" | "default" | "secondary";
}) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  return (
    <Button
      type="button"
      size={size}
      variant={variant}
      className={cn("min-h-11", className)}
      onClick={async () => {
        setState((await copyText(text)) ? "copied" : "failed");
        window.setTimeout(() => setState("idle"), 2500);
      }}
    >
      {state === "copied" ? <Check aria-hidden /> : <Copy aria-hidden />}
      <span aria-live="polite">{state === "copied" ? "Copied" : state === "failed" ? "Copy failed" : label}</span>
    </Button>
  );
}

type Made = { kind: "recovery" | "magiclink"; link: string };

/** "Copy reset link" and "Copy login link", with the link, its warning and a ready message. */
export function AccountLinkTools({ id, name, blocked }: { id: string; name: string | null; blocked?: string }) {
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState<Made["kind"] | null>(null);
  const [made, setMade] = useState<Made | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  if (blocked) return <p className="text-sm text-muted-foreground">{blocked}</p>;

  const make = (kind: Made["kind"]) => {
    setError(null);
    setCopied(false);
    setBusy(kind);
    start(async () => {
      const result = await makeAccountLink(id, kind);
      setBusy(null);
      if (!result.ok) {
        setMade(null);
        setError(result.error);
        return;
      }
      setMade({ kind, link: result.link });
      setCopied(await copyText(result.link));
    });
  };

  return (
    <div className="grid gap-4">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button type="button" className="min-h-11" disabled={pending} onClick={() => make("recovery")}>
          {busy === "recovery" ? <LoaderCircle aria-hidden className="animate-spin" /> : <KeyRound aria-hidden />}
          Copy reset link
        </Button>
        <Button type="button" variant="outline" className="min-h-11" disabled={pending} onClick={() => make("magiclink")}>
          {busy === "magiclink" ? <LoaderCircle aria-hidden className="animate-spin" /> : <LogIn aria-hidden />}
          Copy login link
        </Button>
      </div>

      {error ? (
        <p role="alert" className="text-sm font-medium text-invalid-strong">
          {error}
        </p>
      ) : null}

      {made ? (
        <div className="grid gap-3 rounded-2xl border border-hairline bg-muted/40 p-3.5 md:p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-sm font-semibold text-heading">
              {made.kind === "recovery" ? "Password reset link" : "Login link"}
            </p>
            <p role="status" className="text-xs text-muted-foreground">
              {copied ? "Copied to the clipboard." : "Tap Copy link to copy it."}
            </p>
          </div>
          <label htmlFor={`link-${id}`} className="sr-only">
            The link
          </label>
          <Input
            id={`link-${id}`}
            readOnly
            value={made.link}
            onFocus={(e) => e.currentTarget.select()}
            className="h-11 font-mono text-xs"
          />
          <p className="flex gap-2 rounded-xl border border-warning/60 bg-warning-soft px-3 py-2.5 text-sm text-warning-strong">
            <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
            <span>{LINK_WARNING}</span>
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <CopyButton text={made.link} label="Copy link" />
            <CopyButton text={readyMessage(made.kind, made.link, name)} label="Copy ready message" variant="secondary" />
          </div>
          <p className="text-xs text-muted-foreground">
            The ready message starts with a “Subject:” line. Paste it into a new Gmail message and move that line into the
            subject.
          </p>
        </div>
      ) : null}
    </div>
  );
}

/** "Confirm email" for an account whose confirmation email never arrived. */
export function ConfirmEmailButton({ id, confirmed }: { id: string; confirmed: boolean }) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  if (confirmed && !result) {
    return (
      <p className="flex items-center gap-2 text-sm text-valid-strong">
        <MailCheck aria-hidden className="size-4" /> Email confirmed
      </p>
    );
  }
  return (
    <div className="grid gap-2">
      {!result?.ok ? (
        <Button
          type="button"
          variant="outline"
          className="min-h-11 sm:w-fit"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await confirmUserEmail(id);
              setResult(r.ok ? { ok: true, text: r.message ?? "Done." } : { ok: false, text: r.error });
            })
          }
        >
          {pending ? <LoaderCircle aria-hidden className="animate-spin" /> : <Mail aria-hidden />}
          Confirm email
        </Button>
      ) : null}
      {result ? (
        <p role="status" className={cn("text-sm", result.ok ? "text-valid-strong" : "text-invalid-strong")}>
          {result.text}
        </p>
      ) : null}
    </div>
  );
}

/** Closes a "Can't log in" request from the user's page, with an optional note. */
export function MarkRequestDone({ id }: { id: string }) {
  const [pending, start] = useTransition();
  const [note, setNote] = useState("");
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  if (result?.ok) {
    return (
      <p role="status" className="text-sm font-medium text-valid-strong">
        Request marked done.
      </p>
    );
  }
  return (
    <div className="grid gap-2">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <label htmlFor={`done-note-${id}`} className="sr-only">
          Note for other admins
        </label>
        <Input
          id={`done-note-${id}`}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={500}
          placeholder="Note for other admins (optional)"
          className="h-11 min-w-0 flex-1"
        />
        <Button
          type="button"
          variant="secondary"
          className="min-h-11"
          disabled={pending}
          onClick={() => start(async () => setResult(await markLoginHelpDone(id, note)))}
        >
          {pending ? <LoaderCircle aria-hidden className="animate-spin" /> : <Check aria-hidden />}
          Mark request done
        </Button>
      </div>
      {result && !result.ok ? (
        <p role="alert" className="text-sm text-invalid-strong">
          {result.message}
        </p>
      ) : null}
    </div>
  );
}
