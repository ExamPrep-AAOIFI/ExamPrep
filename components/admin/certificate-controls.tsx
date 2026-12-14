"use client";

import { ShieldX } from "lucide-react";

import { revokeCertificate, setCertificatesEnabled } from "@/app/admin/certificates/actions";
import { SaveStatusText, useSavedValue } from "@/components/profile/use-saved-value";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";

import { ConfirmDialog } from "./confirm-dialog";

/** "Certificates enabled" (off by default): saves itself. */
export function CertificatesEnabledSwitch({ enabled }: { enabled: boolean }) {
  const { value, change, status, error } = useSavedValue<boolean>(enabled, setCertificatesEnabled);
  return (
    <div className="flex min-h-16 items-center gap-4">
      <label htmlFor="certificates-enabled" className="min-w-0 flex-1 cursor-pointer">
        <span className="block font-medium">Certificates enabled</span>
        <span className="block text-sm text-muted-foreground">
          Students who complete every standard get a certificate. Turning this off stops new ones; issued
          certificates stay valid.
          <SaveStatusText status={status} className="ml-2" />
        </span>
        {error ? (
          <span role="alert" className="block text-sm text-invalid-strong">
            {error}
          </span>
        ) : null}
      </label>
      <Switch id="certificates-enabled" checked={value} onCheckedChange={change} />
    </div>
  );
}

export function RevokeCertificateButton({ id, name }: { id: string; name: string }) {
  return (
    <ConfirmDialog
      destructive
      trigger={
        <Button variant="outline" size="sm" className="border-invalid/50 text-invalid-strong hover:border-invalid hover:bg-invalid-soft">
          <ShieldX aria-hidden />
          Revoke
        </Button>
      }
      title={`Revoke ${id}?`}
      description={`The certificate for ${name} will show as not valid on the public check. This can't be undone, and they won't get a new one. The reason is for the team only.`}
      confirmLabel="Revoke"
      reason={{ label: "Reason (for the team)", placeholder: "For example: account shared with someone else." }}
      onConfirm={(reason) => revokeCertificate(id, reason)}
    />
  );
}
