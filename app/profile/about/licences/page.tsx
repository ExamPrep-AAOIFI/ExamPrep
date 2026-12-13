import { Package } from "lucide-react";
import type { Metadata } from "next";

import { ProfileSubPage } from "@/components/profile/sub-page";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { PageSection } from "@/components/ui/page";
import { getLicenceGroups, getLicensedPackages } from "@/lib/licences/load";
import { profileRoutes } from "@/lib/profile/routes";

export const metadata: Metadata = { title: "Open-source licences" };

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");

export default function LicencesPage() {
  const groups = getLicenceGroups();
  const total = getLicensedPackages().length;

  return (
    <ProfileSubPage
      title="Open-source licences"
      description={total ? `${total} packages · grouped by licence` : undefined}
      back={{ href: profileRoutes.about, label: "About StudyHub" }}
    >
      <p className="surface p-4 text-[0.9375rem] leading-relaxed md:p-5">
        StudyHub is built on open-source software. Thank you to everyone who
        writes and looks after these packages and shares them freely.
      </p>

      {groups.length === 0 ? (
        <p className="mt-6 text-[0.9375rem] text-muted-foreground">
          The list is made when the app is built, and this build doesn&apos;t include it.
        </p>
      ) : null}

      {groups.map((g) => (
        <PageSection
          key={g.licence}
          id={`licence-${slugify(g.licence)}`}
          title={`${g.licence} · ${g.packages.length}`}
        >
          <ListGroup>
            {g.packages.map((p) => (
              <ListRow
                key={p.slug}
                href={profileRoutes.licence(p.slug)}
                icon={<Package />}
                tone="muted"
                title={<span className="[overflow-wrap:anywhere]">{p.name}</span>}
                details={`Version ${p.version}`}
              />
            ))}
          </ListGroup>
        </PageSection>
      ))}
    </ProfileSubPage>
  );
}
