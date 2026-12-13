"use client";

import { CircleCheck, Flag, LogIn } from "lucide-react";
import Link from "next/link";
import { RadioGroup } from "radix-ui";
import { useId, useState, useTransition } from "react";

import { submitReport } from "@/app/reports/actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  REPORT_MESSAGE_MAX,
  REPORT_MESSAGE_MIN,
  REPORT_TYPES,
  type ReportLocation,
  type ReportType,
} from "@/lib/reports";
import { cn } from "@/lib/utils";

const BUILD_ID = process.env.NEXT_PUBLIC_BUILD_ID;

/**
 * "Report a problem": a flag button that opens a small sheet. The location
 * and build id are sent for the student; they choose a type and write a
 * message.
 */
export function ReportButton({
  location,
  where,
  className,
  compact = false,
}: {
  location: ReportLocation;
  /** Shown in the sheet, e.g. "Condition 1" or "Qabḍ". */
  where?: string;
  className?: string;
  /** Icon only (the label stays for screen readers). */
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size={compact ? "icon" : "sm"}
          title="Report a problem"
          className={cn("text-muted-foreground", className)}
        >
          <Flag aria-hidden className="size-4" />
          <span className={compact ? "sr-only" : undefined}>Report</span>
        </Button>
      </DialogTrigger>
      {/* data-hold-updates: no update notice or announcement over the form. */}
      <DialogContent data-hold-updates="">
        {/* Remounts each time it opens, so the form starts empty. */}
        {open ? <ReportForm location={location} where={where} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function ReportForm({ location, where }: { location: ReportLocation; where?: string }) {
  const id = useId();
  const [type, setType] = useState<ReportType | "">("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [sent, setSent] = useState(false);
  const [pending, startTransition] = useTransition();

  const length = message.trim().length;
  const tooShort = length < REPORT_MESSAGE_MIN;
  const tooLong = length > REPORT_MESSAGE_MAX;

  if (sent) {
    return (
      <div className="grid gap-4 py-2">
        <DialogTitle className="flex items-center gap-2">
          <CircleCheck aria-hidden className="size-6 text-valid" />
          Thank you!
        </DialogTitle>
        <DialogDescription>
          We&apos;ll check it. You can follow it in Profile → My reports, and
          we&apos;ll let you know when it&apos;s fixed.
        </DialogDescription>
        <DialogClose asChild>
          <Button className="w-full sm:w-auto sm:justify-self-end">Close</Button>
        </DialogClose>
      </div>
    );
  }

  return (
    <form
      className="grid gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (!type) {
          setError("Please choose what kind of problem it is.");
          return;
        }
        if (tooShort || tooLong) {
          setError(
            `Please write between ${REPORT_MESSAGE_MIN} and ${REPORT_MESSAGE_MAX} characters.`,
          );
          return;
        }
        startTransition(async () => {
          const result = await submitReport({ location, type, message, buildId: BUILD_ID });
          if (result.ok) {
            setSent(true);
          } else {
            setError(result.error);
            setNeedsLogin(Boolean(result.needsLogin));
          }
        });
      }}
    >
      <div>
        <DialogTitle className="flex items-center gap-2">
          <Flag aria-hidden className="size-5 text-gold" />
          Report a problem
        </DialogTitle>
        <DialogDescription>
          {where ? (
            <>
              About <span className="font-medium text-foreground">{where}</span>.{" "}
            </>
          ) : null}
          We send the page location with your report.
        </DialogDescription>
      </div>

      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-medium">What kind of problem?</legend>
        <RadioGroup.Root
          aria-label="What kind of problem?"
          value={type}
          onValueChange={(v) => {
            setType(v as ReportType);
            setError(null);
          }}
          className="grid grid-cols-2 gap-2"
        >
          {REPORT_TYPES.map((t) => (
            <RadioGroup.Item
              key={t.value}
              value={t.value}
              className="flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-3 text-left text-sm font-medium transition-colors hover:border-primary/40 data-[state=checked]:border-primary data-[state=checked]:bg-secondary data-[state=checked]:text-secondary-foreground data-[state=checked]:ring-1 data-[state=checked]:ring-primary"
            >
              <span
                aria-hidden
                className="grid size-4 shrink-0 place-items-center rounded-full border border-muted-foreground/60"
              >
                <RadioGroup.Indicator className="size-2 rounded-full bg-primary" />
              </span>
              {t.label}
            </RadioGroup.Item>
          ))}
        </RadioGroup.Root>
      </fieldset>

      <div className="grid gap-2">
        <Label htmlFor={`${id}-message`}>What&apos;s wrong?</Label>
        <textarea
          id={`${id}-message`}
          value={message}
          required
          maxLength={REPORT_MESSAGE_MAX + 200}
          rows={5}
          placeholder="For example: the clause number in the second paragraph should be 2/3."
          aria-describedby={`${id}-count`}
          aria-invalid={tooLong || undefined}
          onChange={(e) => {
            setMessage(e.target.value);
            setError(null);
          }}
          className="w-full resize-y rounded-lg border border-input bg-background px-3 py-2.5 text-base leading-relaxed shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-invalid"
        />
        <p
          id={`${id}-count`}
          className={cn(
            "text-right text-xs tabular-nums",
            tooLong ? "text-invalid-strong" : "text-muted-foreground",
          )}
        >
          {length < REPORT_MESSAGE_MIN && length > 0
            ? `${REPORT_MESSAGE_MIN - length} more characters needed · `
            : null}
          {length} / {REPORT_MESSAGE_MAX}
        </p>
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-lg border border-invalid bg-invalid-soft px-3 py-2 text-sm text-invalid-strong"
        >
          {error}
          {needsLogin ? (
            <Link href="/login" className="ml-1 inline-flex items-center gap-1 font-semibold underline">
              <LogIn aria-hidden className="size-3.5" />
              Log in
            </Link>
          ) : null}
        </p>
      ) : null}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <DialogClose asChild>
          <Button type="button" variant="outline">
            Cancel
          </Button>
        </DialogClose>
        <Button type="submit" disabled={pending}>
          {pending ? "Sending…" : "Send report"}
        </Button>
      </div>
    </form>
  );
}
