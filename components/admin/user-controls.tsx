"use client";

import { ShieldBan, ShieldCheck } from "lucide-react";
import { useId, useState } from "react";

import { setUserRole, suspendUser, unsuspendUser } from "@/app/admin/users/actions";
import { Button } from "@/components/ui/button";
import { ROLES, type Role } from "@/lib/auth/profile-types";
import { ROLE_LABELS } from "@/lib/admin/roles";

import { Field, selectClass } from "./admin-ui";
import { ConfirmDialog } from "./confirm-dialog";

/** Change role (with a confirmation). An admin can't take away their own admin role. */
export function RoleControl({ id, name, role, isSelf }: { id: string; name: string; role: Role; isSelf: boolean }) {
  const [choice, setChoice] = useState<Role>(role);
  const uid = useId();
  const locked = isSelf && role === "admin";
  return (
    <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
      <Field
        id={`${uid}-role`}
        label="Role"
        hint={locked ? "You cannot remove your own admin role." : "Reviewers can manage reports and edit content. Admins can do everything."}
      >
        <select
          id={`${uid}-role`}
          value={choice}
          disabled={locked}
          onChange={(e) => setChoice(e.target.value as Role)}
          aria-describedby={`${uid}-role-hint`}
          className={selectClass}
        >
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABELS[r]}
            </option>
          ))}
        </select>
      </Field>
      <ConfirmDialog
        disabled={locked || choice === role}
        trigger={
          <Button variant="outline" disabled={locked || choice === role}>
            Change role
          </Button>
        }
        title={`Make ${name} ${choice === "admin" ? "an admin" : `a ${ROLE_LABELS[choice].toLowerCase()}`}?`}
        description={
          choice === "admin"
            ? "Admins can change roles, suspend users, send announcements and approve content edits."
            : choice === "reviewer"
              ? "Reviewers can see and resolve reports and submit content edits."
              : "They will lose access to the admin area."
        }
        confirmLabel="Change role"
        onConfirm={() => setUserRole(id, choice)}
      />
    </div>
  );
}

/** Suspend (with a reason) or unsuspend. Never yourself or another admin. */
export function SuspendControl({
  id,
  name,
  suspended,
  canSuspend,
  why,
}: {
  id: string;
  name: string;
  suspended: boolean;
  canSuspend: boolean;
  why?: string;
}) {
  if (suspended) {
    return (
      <ConfirmDialog
        trigger={
          <Button variant="outline">
            <ShieldCheck aria-hidden />
            Enable account
          </Button>
        }
        title={`Enable ${name}'s account?`}
        description="They can log in again straight away."
        confirmLabel="Enable account"
        onConfirm={() => unsuspendUser(id)}
      />
    );
  }
  if (!canSuspend) {
    return <p className="text-sm text-muted-foreground">{why}</p>;
  }
  return (
    <ConfirmDialog
      destructive
      trigger={
        <Button variant="outline" className="border-invalid/50 text-invalid-strong hover:border-invalid hover:bg-invalid-soft">
          <ShieldBan aria-hidden />
          Disable account
        </Button>
      }
      title={`Disable ${name}'s account?`}
      description="They are signed out and cannot log in until you enable the account again. They see a page asking them to contact us. The reason is for the team only."
      confirmLabel="Disable account"
      reason={{ label: "Reason (for the team)", placeholder: "For example: sending abusive reports." }}
      onConfirm={(reason) => suspendUser(id, reason)}
    />
  );
}
