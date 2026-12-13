import { ChevronRight, FileText, Mail, Scale, ShieldCheck } from "lucide-react";
import Link from "next/link";

import { APP_VERSION, CONTACT_EMAIL, DISCLAIMER } from "@/lib/legal";

/** Disclaimer, legal links, contact and the app version. */
export function AboutSection() {
  const links = [
    { href: "/disclaimer", label: "Disclaimer", icon: Scale },
    { href: "/privacy", label: "Privacy", icon: ShieldCheck },
    { href: "/terms", label: "Terms", icon: FileText },
  ];
  return (
    <div className="grid gap-4">
      <p className="rounded-xl border border-gold bg-gold-soft p-4 text-[0.9375rem] leading-relaxed">{DISCLAIMER}</p>
      <ul className="divide-y divide-border rounded-xl border border-border">
        {links.map(({ href, label, icon: Icon }) => (
          <li key={href}>
            <Link href={href} className="flex min-h-12 items-center gap-3 px-4 hover:bg-secondary/50">
              <Icon aria-hidden className="size-4 text-primary" />
              <span className="flex-1 font-medium">{label}</span>
              <ChevronRight aria-hidden className="size-4 text-muted-foreground" />
            </Link>
          </li>
        ))}
        <li>
          <a href={`mailto:${CONTACT_EMAIL}`} className="flex min-h-12 items-center gap-3 px-4 hover:bg-secondary/50">
            <Mail aria-hidden className="size-4 text-primary" />
            <span className="flex-1">
              <span className="block font-medium">Contact</span>
              <span className="block text-sm break-all text-muted-foreground">{CONTACT_EMAIL}</span>
            </span>
          </a>
        </li>
      </ul>
      <p className="text-sm text-muted-foreground">
        App version <span className="font-mono break-all">{APP_VERSION}</span>
      </p>
    </div>
  );
}
