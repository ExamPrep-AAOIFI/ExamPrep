"use client";

import { LoaderCircle, Send } from "lucide-react";
import { useId, useState, useTransition } from "react";

import { requestStatusChange } from "@/app/admin/publish/actions";
import { Button } from "@/components/ui/button";
import type { PublishStatus } from "@/lib/admin/content-files";

import { selectClass } from "./admin-ui";

const OPTIONS: { value: PublishStatus; label: string }[] = [
  { value: "draft", label: "Draft" },
  { value: "in_review", label: "In review" },
  { value: "published", label: "Published" },
];

/** Status select + "Request change": opens a pull request (the server checks the admin role). */
export function StatusSwitch({
  path,
  current,
  label,
  disabled,
}: {
  path: string;
  current: string;
  label: string;
  disabled?: boolean;
}) {
  const id = useId();
  const initial = (current === "approved" ? "in_review" : current) as PublishStatus;
  const [value, setValue] = useState<PublishStatus>(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={id} className="sr-only">
          Status of {label}
        </label>
        <select
          id={id}
          value={value}
          onChange={(e) => {
            setValue(e.target.value as PublishStatus);
            setError(null);
          }}
          disabled={disabled || pending}
          className={`${selectClass} w-auto min-w-36`}
        >
          {OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          disabled={disabled || pending || value === initial}
          onClick={() =>
            startTransition(async () => {
              const result = await requestStatusChange(path, value);
              if (result && !result.ok) setError(result.error);
            })
          }
        >
          {pending ? <LoaderCircle aria-hidden className="animate-spin" /> : <Send aria-hidden />}
          Request change
        </Button>
      </div>
      {error ? (
        <p role="alert" className="text-sm font-medium text-invalid-strong">
          {error}
        </p>
      ) : null}
    </div>
  );
}
