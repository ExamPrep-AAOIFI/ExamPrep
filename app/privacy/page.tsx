import type { Metadata } from "next";
import Link from "next/link";

import { LegalPage } from "@/components/legal-page";
import { CONTACT_EMAIL } from "@/lib/legal";

export const metadata: Metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy" updated="December 2026">
      <p>
        StudyHub is a study app made by students. We keep only what we need to
        run it, and we never sell your data.
      </p>

      <h2>What we store</h2>
      <ul>
        <li>Your email address and password (the password is stored encrypted by our login provider, Supabase).</li>
        <li>Your name, username and profile photo, if you add one.</li>
        <li>Your goals: your study goal, exam date, daily goal, daily review size and time zone.</li>
        <li>Your progress: lessons passed, quiz answers and scores, and the minutes you spend on lessons, quizzes and practice.</li>
        <li>
          Your practice: your review schedule (which questions and flashcards
          are due, and when), your daily review answers and flashcard
          ratings, and your practice quiz answers and scores.
        </li>
        <li>
          Your mock exams: the questions drawn, each answer and flag as you
          save it, when you started and finished, and your score.
        </li>
        <li>
          Your challenges: daily challenges and speed rounds (questions,
          answers, points), and the duels and team challenges you host, join
          or are invited to, with your answers and score. The other players
          in a duel or team challenge see your name, username, photo and
          score in that challenge. The teams you create or join (name,
          members, who invited whom); team members see each other&apos;s
          name, username and photo.
        </li>
        <li>
          Your standard tests (questions drawn, answers, score) and the
          standards you completed. If you earn the completion certificate:
          its ID, the name printed on it and the completion date. Anyone with
          its link or ID can check whether it is valid and see that name and
          date, nothing else.
        </li>
        <li>
          Your badges and when you earned them. Your friends, friend requests
          (sent, accepted or declined) and the people you blocked.
        </li>
        <li>
          Your public profile (/u/your-username): your photo, name, username,
          country (if you chose one), badges, current streak and lessons
          passed, and your certificate only if you choose to show it. By
          default only your friends see it; you can change this to Everyone
          or Only me in Profile → Privacy. People you block always see it as
          private.
        </li>
        <li>
          The weekly league: your points are worked out from your challenges.
          Other students see your name, username, photo, country flag (if
          you chose a country) and points on the leaderboard (and among last week&apos;s top 3), unless you choose
          &ldquo;Hide me from the league&rdquo; in Profile.
        </li>
        <li>
          Push notifications, only if you turn them on: for each browser, the
          push address and keys the browser gives us, and its user agent. We
          use them only to send the notifications you chose in Profile →
          Notifications, through your browser&apos;s push service (for
          example Google, Mozilla or Apple). Turning them off on a device
          deletes them.
        </li>
        <li>
          Your country, only if you choose one in Edit profile (shown as a
          flag), and the app language you choose in Profile → Language.
        </li>
        <li>Your bookmarks and notes.</li>
        <li>Problems you report to us, with where in the app you reported them.</li>
        <li>
          Messages you send us from Contact us (topic, subject, message, the
          app version, and a screenshot if you attach one), and our replies.
          Screenshots are kept in private storage.
        </li>
        <li>Your notifications, and which announcements you have already seen.</li>
        <li>
          If an admin suspends your account: when and why. For reviewers and
          admins: a log of the actions they take in the admin area.
        </li>
      </ul>

      <h2>Why</h2>
      <ul>
        <li>To let you log in and keep your progress across devices.</li>
        <li>To show your streak, stats and learning path.</li>
        <li>To fix mistakes you report, and tell you when we have.</li>
        <li>To answer your messages and requests.</li>
      </ul>
      <p>
        Your profile, progress and notes are private: other students cannot see
        them. Reviewers and admins can read the reports and messages you send
        (with your username, and any screenshot), so they can check, fix and
        answer them. Admins can see your email,
        username, role, sign-up date, last activity and how many lessons you
        have passed, to run the app and keep it safe. Admins also see totals
        (such as how many people studied each day) and how often each quiz
        question is answered correctly, without names, to improve the
        content; they can download these details, including your quiz
        results, as a file, and every download is logged. Your username may be shown to others in future features, such as
        challenges. Your theme and text size are saved only on your device.
      </p>
      <p>
        <strong>Offline reading.</strong> Lessons you open or download are saved
        on your own device, never on our servers, so you can read them without
        internet. They are removed when you sign out, and you can remove them
        any time from the standard&apos;s page. Study minutes counted while
        offline wait on your device and are added to your progress once you are
        back online.
      </p>

      <h2>Who we share it with</h2>
      <p>
        No one, except the services that run the app: Supabase (database,
        login and file storage) and Vercel (hosting). We never sell your data
        or use it for advertising.
      </p>

      <h2>Download or delete your data</h2>
      <p>
        In <Link href="/profile/account">Profile → Account → My data</Link> you can download all
        your data as a file, or delete your account. Deleting your account
        removes your profile, photo, progress, practice, mock exam and challenge history, notes, bookmarks, reports,
        messages and screenshots straight away, and it cannot be undone.
      </p>

      <h2>Questions</h2>
      <p>
        Write to us at <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
    </LegalPage>
  );
}
