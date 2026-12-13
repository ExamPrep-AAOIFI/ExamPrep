"use client";

import { Download, Trash2 } from "lucide-react";
import { useActionState, useState } from "react";

import { deleteAccount, type DeleteState } from "@/app/profile/actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** Download my data, and delete my account (type DELETE to confirm). */
export function DataSection() {
  const [state, action, pending] = useActionState<DeleteState, FormData>(deleteAccount, {});
  const [confirm, setConfirm] = useState("");

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Button asChild variant="outline" size="lg">
        <a href="/api/my-data" download>
          <Download aria-hidden />
          Download my data
        </a>
      </Button>
      <Dialog>
        <DialogTrigger asChild>
          <Button variant="outline" size="lg" className="border-invalid/50 text-invalid-strong hover:bg-invalid-soft">
            <Trash2 aria-hidden />
            Delete my account
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogTitle>Delete your account?</DialogTitle>
          <DialogDescription>
            This removes your profile, photo, progress, quiz results, notes,
            bookmarks, reports and messages for good. It cannot be undone. You may want
            to download your data first.
          </DialogDescription>
          <form action={action} className="mt-5 grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="confirm-delete" className="text-base">
                Type DELETE to confirm
              </Label>
              <Input
                id="confirm-delete"
                name="confirm"
                autoComplete="off"
                autoCapitalize="characters"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="h-12 text-base md:text-base"
              />
            </div>
            {state.error ? (
              <p role="alert" className="text-sm text-invalid-strong">
                {state.error}
              </p>
            ) : null}
            <Button type="submit" size="lg" className="bg-invalid-strong text-background hover:bg-invalid-strong/90" disabled={pending || confirm.trim() !== "DELETE"}>
              {pending ? "Deleting…" : "Delete my account"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
