"use client";

import { Check, Download, Share2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { CERTIFICATE_STATEMENT } from "@/lib/certificates/settings";

/**
 * "Download PDF" and "Share": the share sheet (Web Share API) with the
 * public verification link where there is one, otherwise copies the link.
 */
export function CertificateActions({ pdfHref, verifyPath }: { pdfHref: string; verifyPath: string }) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = new URL(verifyPath, window.location.origin).toString();
    if (navigator.share) {
      try {
        await navigator.share({ title: "My StudyHub certificate", text: CERTIFICATE_STATEMENT, url });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
    } catch {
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
    <div className="flex flex-col gap-3 sm:flex-row">
      <Button asChild size="lg">
        <a href={pdfHref} download>
          <Download aria-hidden />
          Download PDF
        </a>
      </Button>
      <Button type="button" variant="outline" size="lg" onClick={share}>
        {copied ? <Check aria-hidden /> : <Share2 aria-hidden />}
        <span aria-live="polite">{copied ? "Link copied" : "Share"}</span>
      </Button>
    </div>
  );
}
