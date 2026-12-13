import type { Metadata } from "next";

import { PageShell } from "@/components/ui/page";
import { ListGroup } from "@/components/ui/list-row";
import { PageHeader } from "@/components/study/page-header";
import { StandardRow } from "@/components/study/standard-card";
import { getStandards } from "@/lib/content/load";

export const metadata: Metadata = {
  title: "Learn",
};

export default function LearnPage() {
  return (
    <PageShell>
      <PageHeader title="Learn" meta="Pick a standard to see its lessons, key points and terms." />
      <ListGroup label="Standards" className="mt-8">
        {getStandards().map((s) => (
          <StandardRow key={s.slug} standard={s} />
        ))}
      </ListGroup>
    </PageShell>
  );
}
