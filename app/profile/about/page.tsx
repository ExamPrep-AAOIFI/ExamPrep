import { Mail, Scale } from "lucide-react";
import type { Metadata } from "next";

import { ProfileSubPage } from "@/components/profile/sub-page";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { CONTACT_EMAIL, DISCLAIMER, versionLine } from "@/lib/legal";
import { profileRoutes } from "@/lib/profile/routes";

export const metadata: Metadata = { title: "About StudyHub" };

export default function AboutPage() {
  return (
    <ProfileSubPage title="About StudyHub" description="Shari'ah Standards, made clear.">
      <div className="surface p-4 md:p-5">
        <p className="text-[1.0625rem] leading-relaxed">
          StudyHub helps you learn the AAOIFI Shari&apos;ah Standards and prepare
          for the CPSS exam with short lessons in plain English, quizzes graded
          on the server, key points and term cards.
        </p>
      </div>
      <h2 className="mt-8 mb-3 px-1 font-sans text-[0.9375rem] font-semibold text-heading">Disclaimer</h2>
      <p className="surface border-l-2 border-l-gold p-4 text-[0.9375rem] leading-relaxed md:p-5">{DISCLAIMER}</p>
      <ListGroup className="mt-8">
        <ListRow href={profileRoutes.contact()} icon={<Mail />} title="Contact us" details={CONTACT_EMAIL} />
        <ListRow
          href={profileRoutes.licences}
          icon={<Scale />}
          title="Open-source licences"
          details="The free software StudyHub is built on"
        />
      </ListGroup>
      <p className="mt-6 text-center text-sm text-muted-foreground">{versionLine()}</p>
    </ProfileSubPage>
  );
}
