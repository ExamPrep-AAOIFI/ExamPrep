import type { Metadata } from "next";
import Link from "next/link";

import { LegalPage } from "@/components/legal-page";
import { CONTACT_EMAIL, DISCLAIMER } from "@/lib/legal";

export const metadata: Metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <LegalPage title="Terms" updated="December 2026">
      <p>By using StudyHub you agree to these simple terms.</p>

      <h2>Study material only</h2>
      <p>{DISCLAIMER}</p>
      <p>
        StudyHub helps you revise. It does not give Shari&apos;ah rulings
        (fatwas) or professional advice, and passing our quizzes does not
        guarantee any exam result.
      </p>

      <h2>Your account</h2>
      <ul>
        <li>Keep your password safe; you are responsible for your account.</li>
        <li>Choose a respectful username. We may change usernames that are offensive or pretend to be someone else.</li>
        <li>Use the app fairly: don&apos;t try to break it, overload it, or get at other people&apos;s data.</li>
      </ul>

      <h2>Your content</h2>
      <p>
        Your notes are yours. When you report a problem, you let us use your
        report to improve the lessons.
      </p>

      <h2>Our content</h2>
      <p>
        Lessons, questions and other study material are written by the
        StudyHub team. Please don&apos;t copy them to other sites or apps.
      </p>

      <h2>Changes and ending</h2>
      <p>
        We may update the app and these terms. You can stop using StudyHub and
        delete your account at any time in{" "}
        <Link href="/profile">Profile → My data</Link>. See our{" "}
        <Link href="/privacy">Privacy</Link> page for how we handle your data.
      </p>

      <h2>Contact</h2>
      <p>
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
      </p>
    </LegalPage>
  );
}
