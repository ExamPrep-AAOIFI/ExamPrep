"use client";

import { Info } from "lucide-react";
import { useState } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";

/**
 * A small round "i" next to a section title. Explanations are never always
 * on screen: they open in a small sheet only when tapped.
 */
export function InfoButton({
  title,
  children,
}: {
  /** The sheet's title, also the button's name ("About Flashcards"). */
  title: string;
  /** Short lines: use <InfoLine> for "When" / "Why". */
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`About ${title}`}
        className="-my-2 -mr-2 grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:text-primary"
      >
        <Info aria-hidden className="size-[1.125rem]" />
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription asChild>
            <div className="grid gap-3 text-[0.9375rem] leading-relaxed">{children}</div>
          </DialogDescription>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** One labelled line inside an InfoButton sheet. */
export function InfoLine({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <p>
      <span className="font-semibold text-heading">{label}: </span>
      {children}
    </p>
  );
}
