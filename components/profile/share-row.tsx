"use client";

import { Check, Share2 } from "lucide-react";
import { useState } from "react";

import { IconTile } from "@/components/ui/list-row";

const SHARE_TEXT = "StudyHub: short, clear lessons on the AAOIFI Shari'ah Standards for the CPSS exam.";

/**
 * Share StudyHub: the device's share sheet (Web Share API) where there is
 * one, otherwise copies the link. Looks like a ListRow.
 */
export function ShareRow() {
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = window.location.origin;
    if (navigator.share) {
      try {
        await navigator.share({ title: "StudyHub", text: SHARE_TEXT, url });
        return;
      } catch (error) {
        // Closing the share sheet is not an error.
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Older browsers: select-and-copy fallback.
      const input = document.createElement("textarea");
      input.value = url;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      input.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2500);
  }

  return (
    <li className="min-w-0">
      <button
        type="button"
        onClick={share}
        className="group flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-secondary/40"
      >
        <IconTile tone="soft">{copied ? <Check /> : <Share2 />}</IconTile>
        <span className="min-w-0 flex-1">
          <span className="block leading-snug font-medium text-heading">Share StudyHub</span>
          <span className="mt-0.5 block truncate text-sm text-muted-foreground" aria-live="polite">
            {copied ? "Link copied" : "Tell a friend who is studying"}
          </span>
        </span>
      </button>
    </li>
  );
}
