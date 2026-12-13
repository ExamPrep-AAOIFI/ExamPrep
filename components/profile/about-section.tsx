import { FileText, Mail, Scale, ShieldCheck } from "lucide-react";

import { ListGroup, ListRow } from "@/components/ui/list-row";
import { APP_VERSION, CONTACT_EMAIL, DISCLAIMER } from "@/lib/legal";

/** Disclaimer, legal links, contact and the app version. */
export function AboutSection() {
  return (
    <div className="grid gap-3">
      <p className="surface border-l-2 border-l-gold p-4 text-[0.9375rem] leading-relaxed">
        {DISCLAIMER}
      </p>
      <ListGroup>
        <ListRow href="/disclaimer" icon={<Scale />} title="Disclaimer" details="Our relationship with AAOIFI" />
        <ListRow href="/privacy" icon={<ShieldCheck />} title="Privacy" details="What we store and why" />
        <ListRow href="/terms" icon={<FileText />} title="Terms" details="Using StudyHub" />
        <ListRow
          href={`mailto:${CONTACT_EMAIL}`}
          external
          icon={<Mail />}
          title="Contact"
          details={<span className="break-all">{CONTACT_EMAIL}</span>}
        />
      </ListGroup>
      <p className="px-1 text-sm text-muted-foreground">
        App version <span className="font-mono break-all">{APP_VERSION}</span>
      </p>
    </div>
  );
}
