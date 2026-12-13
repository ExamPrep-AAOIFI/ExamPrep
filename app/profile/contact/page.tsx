import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { ContactForm, PreferEmail } from "@/components/help/contact-form";
import { ProfileSubPage } from "@/components/profile/sub-page";
import { getCurrentUser } from "@/lib/auth/profile";
import { isFeedbackTopic } from "@/lib/help/feedback";
import { CONTACT_EMAIL } from "@/lib/legal";

export const metadata: Metadata = { title: "Contact us" };

export default function ContactPage({ searchParams }: PageProps<"/profile/contact">) {
  return (
    <ProfileSubPage title="Contact us" description="Questions, ideas or problems with the app: we read every message.">
      <Contact searchParams={searchParams} />
      <PreferEmail address={CONTACT_EMAIL} />
    </ProfileSubPage>
  );
}

async function Contact({ searchParams }: Pick<PageProps<"/profile/contact">, "searchParams">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { topic } = await searchParams;
  return (
    <ContactForm
      // A new form when the topic in the URL changes (Request a feature).
      key={String(topic)}
      userId={user.id}
      email={user.email}
      initialTopic={isFeedbackTopic(topic) ? topic : "general"}
    />
  );
}
