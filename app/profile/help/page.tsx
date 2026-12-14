import { ChevronDown, Flag, Lightbulb, Mail } from "lucide-react";
import type { Metadata } from "next";

import { ProfileSubPage } from "@/components/profile/sub-page";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { PageSection } from "@/components/ui/page";
import { MESSAGES_PER_DAY } from "@/lib/help/feedback";
import { PASS_MARK } from "@/lib/learning/settings";
import { profileRoutes } from "@/lib/profile/routes";

export const metadata: Metadata = { title: "Help and FAQ" };

const FAQ: { group: string; items: { q: string; a: React.ReactNode }[] }[] = [
  {
    group: "Lessons and quizzes",
    items: [
      {
        q: "How do lessons unlock?",
        a: (
          <>
            Lesson 1 of each standard is ready from the start. Pass a lesson&apos;s
            quiz with {Math.round(PASS_MARK * 100)}% or more and the next lesson
            becomes ready. You can still open locked lessons in Preview to read
            ahead.
          </>
        ),
      },
      {
        q: "Can I retake a quiz?",
        a: "Yes, as often as you like. Each try draws a fresh set of questions where possible, and your best score is kept.",
      },
      {
        q: "Why can't I see the answers before I submit?",
        a: "Quizzes are graded on our server, so the answers are only sent after you submit. You then see the right answer, why, and a link back to the part of the lesson to re-read.",
      },
      {
        q: "What are checkpoints?",
        a: "Short practice questions inside a lesson. They don't count towards anything: they're there to check you understood the card you just read.",
      },
    ],
  },
  {
    group: "Practice",
    items: [
      {
        q: "What is the daily review?",
        a: "A short set each day of questions you got wrong in a quiz and flashcards that are due. Each right answer moves an item to a later box (1, 3, 7, 14, then 30 days); a wrong one brings it back tomorrow. Choose how many items a day in Profile → Daily review.",
      },
      {
        q: "Which flashcards do I see?",
        a: "The terms from lessons you have started. Rate each card Again, Good or Easy; Easy skips a box. Browse all lets you flip through every card without changing the schedule.",
      },
      {
        q: "Do practice quizzes count towards my lessons?",
        a: "No. Practice quizzes use lessons you have passed and never change your lesson progress, though the time you spend counts towards your daily goal.",
      },
    ],
  },
  {
    group: "Goals and streaks",
    items: [
      {
        q: "What counts towards my daily goal?",
        a: "Time on lessons, quizzes and practice while the page is open on your screen. Any study keeps your streak going, even a minute or two. Your daily goal is a separate target you can aim for.",
      },
      {
        q: "What is a streak freeze?",
        a: "You earn one for every 7 days in a row that you study, and can hold 2. If you miss a day, a freeze is used automatically and your streak carries on. See them under Progress.",
      },
      {
        q: "Which time zone is used?",
        a: "Your device's time zone, saved the first time you study. Days start at midnight where you are.",
      },
    ],
  },
  {
    group: "Problems and messages",
    items: [
      {
        q: "I found a mistake in a lesson. What should I do?",
        a: "Tap Report on that lesson card, key point, term or quiz result. It tells us exactly where the problem is. You can follow it under Profile → My reports.",
      },
      {
        q: "How do I contact the team?",
        a: `Use Contact us below. You can send up to ${MESSAGES_PER_DAY} messages a day, and our replies appear under Profile → My messages (we also send you a notification).`,
      },
    ],
  },
  {
    group: "Your account and data",
    items: [
      {
        q: "How do I change my password?",
        a: "Profile → Account → Change password. You'll need your current password.",
      },
      {
        q: "Can I download or delete my data?",
        a: "Yes. Profile → Account → My data lets you download everything we store as a file, or delete your account for good.",
      },
      {
        q: "Is StudyHub made by AAOIFI?",
        a: "No. StudyHub is independent study material. See About StudyHub for our full disclaimer.",
      },
    ],
  },
];

export default function HelpPage() {
  return (
    <ProfileSubPage title="Help and FAQ" description="Quick answers to common questions.">
      {FAQ.map((group, g) => (
        <PageSection key={group.group} id={`faq-${g}`} title={group.group} className={g === 0 ? "mt-0" : undefined}>
          <div className="surface divide-y divide-border/70 overflow-hidden">
            {group.items.map((item) => (
              <details key={item.q} className="group">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-medium text-heading transition-colors hover:bg-secondary/40 [&::-webkit-details-marker]:hidden">
                  {item.q}
                  <ChevronDown
                    aria-hidden
                    className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180"
                  />
                </summary>
                <p className="px-4 pb-4 text-[0.9375rem] leading-relaxed text-muted-foreground">{item.a}</p>
              </details>
            ))}
          </div>
        </PageSection>
      ))}

      <PageSection id="still-stuck" title="Still need help?">
        <ListGroup>
          <ListRow href={profileRoutes.contact()} icon={<Mail />} title="Contact us" details="We usually reply within a few days" />
          <ListRow href={profileRoutes.contact("feature")} icon={<Lightbulb />} title="Request a feature" details="Ideas are always welcome" />
          <ListRow href={profileRoutes.reports} icon={<Flag />} title="My reports" details="Mistakes you reported in lessons" />
        </ListGroup>
      </PageSection>
    </ProfileSubPage>
  );
}
