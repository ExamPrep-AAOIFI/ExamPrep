import type { Metadata } from "next";
import Link from "next/link";

import { LegalPage } from "@/components/legal-page";
import { CONTACT_EMAIL } from "@/lib/legal";

export const metadata: Metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy" updated="December 2026">
      <p>
        StudyHub is a free study app for AAOIFI&apos;s Shari&apos;ah Standards, made by a small team of students. This page
        explains what we collect, why, who can see it, and the choices you have. In short: we keep only what the app
        needs to work, we never sell your data, and we never use it for advertising.
      </p>

      <h2>1. What we collect</h2>
      <p>
        <strong>Your account.</strong> Your email address and password (stored encrypted by our login provider,
        Supabase), your name, username, and profile photo and country if you add them.
      </p>
      <p>
        <strong>How you study.</strong> What brings you to StudyHub (studying, working, teaching or curious), your goal
        (CPSS or learning), your exam date, daily goal, the time of day you plan to study, your weekly rest day, your daily review size, app
        language and time zone. You give these during sign-up and can change them in Profile.
      </p>
      <p>
        <strong>Your learning.</strong> Lessons passed; answers and scores in lesson quizzes, practice, daily review,
        flashcards, standard tests and mock exams (including which mock paper); your review schedule and which standards you have opened; the minutes you study each day; your
        bookmarks, notes and highlights; the words you mark as understood (your word bank); the badges you earn; and, if you earn it, your completion certificate (its ID, the name
        printed on it and the date).
      </p>
      <p>
        <strong>The study helper (AI).</strong> When you ask the study helper about a lesson card, we send your question
        and that card&apos;s lesson text to an AI service (through Vercel AI Gateway or Google&apos;s Gemini API) to
        write the answer. We never send your name, email or any other account details with it, and we don&apos;t keep
        your questions or the answers: we only count how many questions you ask each day, for the daily limit. Please
        don&apos;t write personal details in your questions. The AI service may keep the text it receives under its own
        terms.
      </p>
      <p>
        <strong>Challenges and friends.</strong> Daily challenges, speed rounds, duels and team challenges (questions,
        answers, points), the teams you create or join, your friends, friend requests and the people you block, your
        study partner (and when each of you last sent a nudge), and your weekly league points.
      </p>
      <p>
        <strong>When you contact us.</strong> Problems you report (with where in the app), messages you send from
        Contact us (with the app version and any screenshot you attach), and our replies. Screenshots are kept in
        private storage.
      </p>
      <p>
        <strong>Notifications.</strong> Your in-app notifications and which announcements you have seen. If you turn on
        push notifications: for each browser, the push address and keys it gives us and its user agent. Turning them
        off on a device deletes them.
      </p>
      <p>
        <strong>Admin records.</strong> If an admin suspends an account: when and why. For reviewers and admins: a log
        of the actions they take in the admin area.
      </p>

      <h2>2. What stays only on your device</h2>
      <ul>
        <li>Your theme and text size.</li>
        <li>
          Lessons and app screens you open, and lessons you download, for offline use. They never go to our servers, they are removed when you
          sign out, and you can remove them any time from the standard&apos;s page.
        </li>
        <li>Study minutes counted while offline, until you are back online and they are added to your progress.</li>
        <li>Your answers in the welcome screens, until you create an account.</li>
      </ul>

      <h2>3. Why we use it</h2>
      <ul>
        <li>To let you sign in and keep your progress on every device.</li>
        <li>To build your learning path, study plan, reviews, streak and statistics.</li>
        <li>To run challenges, the weekly league, friends and your public profile.</li>
        <li>To send the reminders and notifications you choose.</li>
        <li>To fix mistakes you report, answer your messages and keep the app safe.</li>
        <li>To improve the lessons and questions, using totals without names.</li>
      </ul>

      <h2>4. Who can see what</h2>
      <ul>
        <li>
          <strong>Only you:</strong> your email, goals, progress, answers, notes, bookmarks, review schedule and study
          time.
        </li>
        <li>
          <strong>Your public profile</strong> (/u/your-username): photo, name, username, country, badges, current
          streak and lessons passed, and your certificate only if you choose to show it. By default only your friends
          see it; you can choose Everyone or Only me in Profile → Privacy. People you block always see it as private.
        </li>
        <li>
          <strong>If you ask for help logging in</strong>: the email, name and message you send, and whether an account
          uses that email. Only admins see it, to help you. When an admin helps you (makes a reset or login link for
          you, confirms your email, or disables or enables your account), we keep a note of which admin did what and when,
          with your email. The link itself is never stored.
        </li>
        <li>
          <strong>Your study partner</strong>, if you choose one: your minutes on each of the last 7 days and your current
          streak. Never your scores, answers or notes. Either of you can end it at any time.
        </li>
        <li>
          <strong>Other players:</strong> in a duel or team challenge, the players see your name, username, photo and
          score; team members see each other&apos;s name, username and photo.
        </li>
        <li>
          <strong>The weekly league:</strong> other students see your name, username, photo, country flag and points,
          unless you choose &ldquo;Hide me from the league&rdquo;.
        </li>
        <li>
          <strong>Certificate checks:</strong> anyone with its link or ID sees only whether it is valid, the name on it
          and the date.
        </li>
        <li>
          <strong>The StudyHub team:</strong> reviewers and admins read the reports and messages you send. Admins can
          see your email, username, role, sign-up date, last activity and lessons passed, to run the app and keep it
          safe, and totals such as daily activity and how often each question is answered correctly. Admin downloads
          of this information are logged.
        </li>
      </ul>

      <h2>5. Services we rely on</h2>
      <p>
        Supabase (database, sign-in and file storage) and Vercel (hosting) process data on our behalf. Push
        notifications pass through your browser&apos;s push service (for example Google, Mozilla or Apple). We share
        your data with no one else.
      </p>

      <h2>6. How long we keep it</h2>
      <p>
        We keep your data while your account exists. When you delete your account, your profile, photo, progress,
        practice, mock exam and challenge history, notes, bookmarks, reports, messages and screenshots are deleted
        straight away. This cannot be undone.
      </p>

      <h2>7. Your choices and rights</h2>
      <ul>
        <li>
          See and download everything we store about you, or delete your account, in{" "}
          <Link href="/profile/account">Profile → Account</Link>.
        </li>
        <li>Correct your details in Profile at any time.</li>
        <li>Choose who sees your profile, hide from the league, and turn notifications on or off.</li>
        <li>Ask us anything about your data at the address below.</li>
      </ul>

      <h2>8. Security</h2>
      <p>
        Data travels encrypted (HTTPS). Each person can reach only their own records, enforced in the database
        itself, and our secret keys never reach your browser. No system is perfect: please use a strong, unique
        password.
      </p>

      <h2>9. Changes to this page</h2>
      <p>
        When we start storing something new, we update this page first and change the date at the top. For important
        changes we also tell you in the app.
      </p>

      <h2>10. Contact</h2>
      <p>
        Questions or requests: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
    </LegalPage>
  );
}
