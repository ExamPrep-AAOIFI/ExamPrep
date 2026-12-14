import type { Metadata } from "next";
import Link from "next/link";

import { LegalPage } from "@/components/legal-page";
import { CONTACT_EMAIL, DISCLAIMER } from "@/lib/legal";

export const metadata: Metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <LegalPage title="Terms" updated="December 2026">
      <p>
        These terms explain how StudyHub may be used. By creating an account or using the app, you agree to them.
        Please read them together with our <Link href="/privacy">Privacy</Link> page.
      </p>

      <h2>1. About StudyHub</h2>
      <p>
        StudyHub is a free, non-commercial study app made by a small team of students, to help people learn Islamic
        finance through AAOIFI&apos;s Shari&apos;ah Standards and prepare for the CPSS exam.
      </p>

      <h2>2. Study material, not rulings</h2>
      <p>{DISCLAIMER}</p>
      <ul>
        <li>StudyHub does not give Shari&apos;ah rulings (fatwas), legal, financial or professional advice.</li>
        <li>Our lessons are written in our own words. Where they differ from the standards, the official text prevails.</li>
        <li>Quiz scores, mock exams, study plans and certificates do not guarantee any exam result.</li>
        <li>
          The StudyHub certificate shows that you completed our course. It is not an AAOIFI qualification and does not
          replace the CPSS certificate.
        </li>
      </ul>

      <h2>3. Your account</h2>
      <ul>
        <li>Give accurate details and keep your password safe. You are responsible for activity on your account.</li>
        <li>
          Choose a respectful name and username. We may change usernames that are offensive or that pretend to be
          someone else.
        </li>
        <li>One person, one account.</li>
      </ul>

      <h2>4. Fair and respectful use</h2>
      <ul>
        <li>Play challenges and the league fairly: no automated answering, shared accounts or other tricks.</li>
        <li>Treat other learners with respect in names, team names, messages and reports.</li>
        <li>Don&apos;t try to break, overload or get around the app, or reach other people&apos;s data.</li>
      </ul>
      <p>
        If someone breaks these rules, we may remove content, reset scores, revoke a certificate or suspend the
        account. Where we can, we explain why.
      </p>

      <h2>5. Content</h2>
      <ul>
        <li>
          Lessons, questions, terms and other study material are written by the StudyHub team. Please don&apos;t copy
          them to other sites or apps.
        </li>
        <li>
          AAOIFI&apos;s Shari&apos;ah Standards belong to AAOIFI. We refer to them by number and clause; we do not
          reproduce them.
        </li>
        <li>
          Your notes are yours. When you report a problem or send feedback, you allow us to use it to improve
          StudyHub.
        </li>
      </ul>

      <h2>6. Availability</h2>
      <p>
        We work hard to keep StudyHub accurate and available, but it is provided as it is, without guarantees. Features
        may change, pause or end. To the extent the law allows, we are not responsible for losses arising from using
        the app or relying on its content.
      </p>

      <h2>7. Ending</h2>
      <p>
        You can stop using StudyHub and delete your account at any time in{" "}
        <Link href="/profile/account">Profile → Account</Link>.
      </p>

      <h2>8. Changes to these terms</h2>
      <p>
        We may update these terms as StudyHub grows. We change the date at the top, and for important changes we tell
        you in the app. Continuing to use StudyHub means you accept the updated terms.
      </p>

      <h2>9. Contact</h2>
      <p>
        Questions about these terms: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
    </LegalPage>
  );
}
