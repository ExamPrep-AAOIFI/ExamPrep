import {
  Bookmark,
  CalendarCheck,
  CircleHelp,
  Flag,
  Info,
  Lightbulb,
  LogOut,
  Mail,
  Megaphone,
  MessagesSquare,
  Palette,
  ShieldCheck,
  Target,
  Timer,
  UserCog,
  FileText,
  BellRing,
  Trophy,
  Award,
  Medal,
  Shield,
  UserRound,
  UsersRound,
} from "lucide-react";
import { BADGES } from "@/lib/badges/settings";
import { PROFILE_VISIBILITY_LABELS } from "@/lib/auth/profile-types";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { logOut } from "@/app/auth/actions";
import { FormMessage } from "@/components/auth/form-message";
import { AppearanceDetail } from "@/components/profile/appearance-detail";
import { ProfileHeader } from "@/components/profile/profile-header";
import { QuickStats } from "@/components/profile/quick-stats";
import { ShareRow } from "@/components/profile/share-row";
import { Button } from "@/components/ui/button";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { PageSection, PageShell } from "@/components/ui/page";
import { isAdminRole, isStaffRole } from "@/lib/admin/roles";
import { getCurrentUser } from "@/lib/auth/profile";
import { versionLine } from "@/lib/legal";
import { getProfileSummary } from "@/lib/profile/data";
import { certificateRoutes } from "@/lib/certificates/routes";
import { getStandards } from "@/lib/content/load";
import { countdownLabel, daysBetween } from "@/lib/profile/dates";
import { profileRoutes } from "@/lib/profile/routes";
import { PUSH_SWITCHES, type PushPrefs } from "@/lib/push/settings";

export const metadata: Metadata = {
  title: "Profile",
};

export default function ProfilePage() {
  return (
    <PageShell width="narrow">
      <Suspense
        fallback={
          <p className="text-base text-muted-foreground" role="status">
            Loading your profile…
          </p>
        }
      >
        <Profile />
      </Suspense>
    </PageShell>
  );
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

async function Profile() {
  // Reads the login cookies, so this runs on every request. proxy.ts already
  // redirects signed-out visitors; this check is a second line of defence.
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { today, streak, stats, counts, certificate } = await getProfileSummary(user);
  const standardCount = getStandards().length;

  const goalDetail =
    user.goal === "cpss"
      ? user.examDate
        ? `CPSS · ${countdownLabel(daysBetween(today, user.examDate)).toLowerCase()}`
        : "CPSS · set your exam date"
      : "Learn at my own pace";
  const messagesDetail =
    counts.messages == null
      ? "Your messages and our replies"
      : counts.messages === 0
        ? "No messages yet"
        : `${plural(counts.messages, "message")}${counts.replies ? ` · ${plural(counts.replies, "reply", "replies")}` : ""}`;

  return (
    <>
      <ProfileHeader
        id={user.id}
        name={user.displayName}
        username={user.username}
        avatarUrl={user.avatarUrl}
        role={user.role}
      />

      <div className="mt-6">
        <QuickStats stats={stats} streak={streak.current} href="/progress" />
      </div>

      {!user.hasProfile ? (
        <div className="mt-6">
          <FormMessage type="info">
            Your profile hasn&apos;t been created yet, so some details are
            missing. (The profiles migration may not have been run.)
          </FormMessage>
        </div>
      ) : null}

      <PageSection id="my-learning" title="My learning">
        <ListGroup>
          <ListRow href={profileRoutes.goal} icon={<Target />} tone="gold" title="Goal and exam date" details={goalDetail} />
          <ListRow
            href={profileRoutes.dailyGoal}
            icon={<Timer />}
            tone="gold"
            title="Daily goal"
            details={`${user.dailyGoalMinutes} min · ${streak.current}-day streak`}
          />
          <ListRow
            href={profileRoutes.dailyReview}
            icon={<CalendarCheck />}
            tone="gold"
            title="Daily review"
            details={`${user.dailyReviewSize} items a day`}
          />
          <ListRow
            href={certificateRoutes.mine}
            icon={<Award />}
            tone="gold"
            title="Certificate"
            details={
              certificate && !certificate.revoked
                ? `Earned · ${certificate.id}`
                : `${counts.completed} of ${standardCount} standards completed`
            }
          />
          <ListRow
            href={profileRoutes.bookmarks}
            icon={<Bookmark />}
            title="Bookmarks and notes"
            details={`${plural(counts.bookmarks, "bookmark")} · ${plural(counts.notes, "note")}`}
          />
          <ListRow
            href={profileRoutes.reports}
            icon={<Flag />}
            title="My reports"
            details={counts.reports ? plural(counts.reports, "report") : "Problems you reported in lessons"}
          />
        </ListGroup>
      </PageSection>

      <PageSection id="badges-friends" title="Badges and friends">
        <ListGroup>
          <ListRow
            href={profileRoutes.badges}
            icon={<Medal />}
            tone="gold"
            title="Badges"
            details={`${counts.badges} of ${BADGES.length} earned`}
          />
          <ListRow
            href={profileRoutes.friends}
            icon={<UsersRound />}
            title="Friends"
            details={[
              plural(counts.friends, "friend"),
              counts.friendRequests ? plural(counts.friendRequests, "request") : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          />
          {user.username ? (
            <ListRow
              href={profileRoutes.publicProfile(user.username)}
              icon={<UserRound />}
              title="My public profile"
              details={`Visible to: ${PROFILE_VISIBILITY_LABELS[user.profileVisibility].label}`}
            />
          ) : null}
        </ListGroup>
      </PageSection>

      {/* Reviewers and admins only (each admin page checks the role again). */}
      {isStaffRole(user.role) ? (
        <PageSection id="admin" title="Admin">
          <ListGroup>
            <ListRow
              href="/admin"
              icon={<ShieldCheck />}
              tone="primary"
              title="Admin"
              details={
                isAdminRole(user.role)
                  ? "Reports, inbox, users, content and stats"
                  : "Reports, inbox and content"
              }
            />
          </ListGroup>
        </PageSection>
      ) : null}

      <PageSection id="settings" title="Settings">
        <ListGroup>
          <ListRow
            href={profileRoutes.appearance}
            icon={<Palette />}
            title="Appearance"
            details={<AppearanceDetail />}
          />
          <ListRow
            href={profileRoutes.notifications}
            icon={<BellRing />}
            title="Notifications"
            details={pushDetail(user.pushPrefs)}
          />
          <ListRow
            href={profileRoutes.league}
            icon={<Trophy />}
            title="Weekly league"
            details={user.leagueHidden ? "Hidden from the leaderboard" : "Shown on the leaderboard"}
          />
          <ListRow
            href={profileRoutes.privacy}
            icon={<Shield />}
            title="Privacy"
            details={`Profile: ${PROFILE_VISIBILITY_LABELS[user.profileVisibility].label}${user.showCertificate ? " · certificate shown" : ""}`}
          />
          <ListRow
            href={profileRoutes.account}
            icon={<UserCog />}
            title="Account"
            details="Email, password, your data"
          />
        </ListGroup>
      </PageSection>

      <PageSection id="help" title="Help and support">
        <ListGroup>
          <ListRow href={profileRoutes.help} icon={<CircleHelp />} title="Help and FAQ" details="Lessons, quizzes, streaks, your data" />
          <ListRow href={profileRoutes.contact()} icon={<Mail />} title="Contact us" details="Questions, problems, partnerships" />
          <ListRow
            href={profileRoutes.contact("feature")}
            icon={<Lightbulb />}
            title="Request a feature"
            details="Tell us what would help you study"
          />
          <ListRow href={profileRoutes.messages} icon={<MessagesSquare />} title="My messages" details={messagesDetail} />
          <ListRow href={profileRoutes.whatsNew} icon={<Megaphone />} title="What's new" details="Announcements from the team" />
          <ShareRow />
        </ListGroup>
      </PageSection>

      <PageSection id="about" title="About">
        <ListGroup>
          <ListRow href={profileRoutes.about} icon={<Info />} title="About StudyHub" details="Who we are and our disclaimer" />
          <ListRow href="/privacy" icon={<ShieldCheck />} title="Privacy" details="What we store and why" />
          <ListRow href="/terms" icon={<FileText />} title="Terms" details="Using StudyHub" />
        </ListGroup>
      </PageSection>

      <form action={logOut} className="mt-10">
        <Button type="submit" variant="outline" size="lg" className="w-full">
          <LogOut aria-hidden />
          Sign out
        </Button>
      </form>
      <p className="mt-4 text-center text-sm text-muted-foreground">{versionLine()}</p>
    </>
  );
}

function pushDetail(prefs: PushPrefs): string {
  const on = PUSH_SWITCHES.filter((s) => prefs[s.key]).length;
  return on === 0 ? "All off" : on === PUSH_SWITCHES.length ? "All on" : `${on} of ${PUSH_SWITCHES.length} on`;
}
