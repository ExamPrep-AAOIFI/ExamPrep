import {
  Award,
  BellRing,
  Bookmark,
  CalendarCheck,
  CircleHelp,
  Compass,
  FileText,
  Flag,
  HeartHandshake,
  Info,
  Languages,
  Lightbulb,
  LogOut,
  Mail,
  Medal,
  Megaphone,
  MessagesSquare,
  Palette,
  Settings,
  Shield,
  ShieldCheck,
  Target,
  Timer,
  Trophy,
  UserCog,
  UserRound,
  UsersRound,
  MessageSquareQuote,
} from "lucide-react";
import { BADGES } from "@/lib/badges/settings";
import { LOCALE_INFO, t, tn } from "@/lib/i18n";
import { redirect } from "next/navigation";

import { SignOutForm } from "@/components/offline/sign-out-form";
import { FormMessage } from "@/components/auth/form-message";
import { AppearanceDetail } from "@/components/profile/appearance-detail";
import { ProfileHeader } from "@/components/profile/profile-header";
import { ShareRow } from "@/components/profile/share-row";
import { Button } from "@/components/ui/button";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { PageSection } from "@/components/ui/page";
import { isAdminRole, isStaffRole } from "@/lib/admin/roles";
import { getCurrentUser } from "@/lib/auth/profile";
import { versionLine } from "@/lib/legal";
import { getProfileSummary } from "@/lib/profile/data";
import { certificateRoutes } from "@/lib/certificates/routes";
import { getStandards } from "@/lib/content/load";
import { countdownLabel, daysBetween } from "@/lib/profile/dates";
import { profileRoutes } from "@/lib/profile/routes";
import { PUSH_SWITCHES, type PushPrefs } from "@/lib/push/settings";

/*
 * The Profile hub and its three group pages (My learning, Settings, Help and
 * support). The hub is short: header, the three groups, badges and friends,
 * Admin (staff), About, sign out. Each group page lists its own rows.
 */

export type ProfileGroup = "learning" | "settings" | "support";

export async function ProfileView({ group }: { group?: ProfileGroup }) {
  // Reads the login cookies, so this runs on every request. proxy.ts already
  // redirects signed-out visitors; this check is a second line of defence.
  const user = await getCurrentUser();
  // CPSS-mode rows (daily goal, review, certificate, badges, partner, league).
  const cpss = user?.goal === "cpss";
  if (!user) redirect("/login");
  const { today, streak, counts, certificate } = await getProfileSummary(user);
  const standardCount = getStandards().length;

  const goalDetail =
    user.goal === "cpss"
      ? user.examDate
        ? t("profile.details.goalCpssCountdown", {
            countdown: countdownLabel(
              daysBetween(today, user.examDate),
            ).toLowerCase(),
          })
        : t("profile.details.goalCpssNoDate")
      : t("profile.details.goalLearn");
  const messagesDetail =
    counts.messages == null
      ? t("profile.details.messagesDefault")
      : counts.messages === 0
        ? t("profile.details.messagesNone")
        : `${tn("profile.counts.messages", counts.messages)}${counts.replies ? ` · ${tn("profile.counts.replies", counts.replies)}` : ""}`;
  const audience = t(`privacy.visibility.${user.profileVisibility}`);

  const hub = !group;

  return (
    <>
      {hub ? (
        <ProfileHeader
          id={user.id}
          name={user.displayName}
          username={user.username}
          avatarUrl={user.avatarUrl}
          role={user.role}
        />
      ) : null}

      {!user.hasProfile ? (
        <div className="mt-6">
          <FormMessage type="info">{t("profile.missingProfile")}</FormMessage>
        </div>
      ) : null}

      {hub ? (
        <PageSection id="sections" title={t("profile.sections.yourAccount")}>
          <ListGroup>
            <ListRow
              href={profileRoutes.learning}
              icon={<Target />}
              tone="gold"
              title={t("profile.sections.myLearning")}
              details={goalDetail}
            />
            <ListRow
              href={profileRoutes.settings}
              icon={<Settings />}
              title={t("profile.sections.settings")}
              details={t("profile.details.settingsGroup")}
            />
            <ListRow
              href={profileRoutes.support}
              icon={<CircleHelp />}
              title={t("profile.sections.help")}
              details={messagesDetail}
            />
          </ListGroup>
        </PageSection>
      ) : null}

      {group === "learning" ? (
        <PageSection id="my-learning" title={t("profile.sections.myLearning")}>
          <ListGroup>
            <ListRow
              href={profileRoutes.goal}
              icon={<Target />}
              tone="gold"
              title={t("profile.rows.goal")}
              details={goalDetail}
            />
            {cpss ? (
              <>
                <ListRow
                  href={profileRoutes.dailyGoal}
                  icon={<Timer />}
                  tone="gold"
                  title={t("profile.rows.dailyGoal")}
                  details={t("profile.details.dailyGoal", {
                    minutes: user.dailyGoalMinutes,
                    days: streak.current,
                  })}
                />
                <ListRow
                  href={profileRoutes.dailyReview}
                  icon={<CalendarCheck />}
                  tone="gold"
                  title={t("profile.rows.dailyReview")}
                  details={t("profile.details.dailyReview", {
                    size: user.dailyReviewSize,
                  })}
                />
                <ListRow
                  href={certificateRoutes.mine}
                  icon={<Award />}
                  tone="gold"
                  title={t("profile.rows.certificate")}
                  details={
                    certificate && !certificate.revoked
                      ? t("profile.details.certificateEarned", {
                          id: certificate.id,
                        })
                      : t("profile.details.certificateProgress", {
                          done: counts.completed,
                          total: standardCount,
                        })
                  }
                />
              </>
            ) : null}
            <ListRow
              href={profileRoutes.bookmarks}
              icon={<Bookmark />}
              title={t("profile.rows.bookmarks")}
              details={t("profile.details.bookmarks", {
                bookmarks: tn("profile.counts.bookmarks", counts.bookmarks),
                notes: tn("profile.counts.notes", counts.notes),
              })}
            />
            <ListRow
              href={profileRoutes.words}
              icon={<MessageSquareQuote />}
              title={t("profile.rows.words")}
              details={t("profile.details.words")}
            />
            <ListRow
              href={profileRoutes.reports}
              icon={<Flag />}
              title={t("profile.rows.reports")}
              details={
                counts.reports
                  ? tn("profile.counts.reports", counts.reports)
                  : t("profile.details.reportsNone")
              }
            />
          </ListGroup>
        </PageSection>
      ) : null}

      {hub ? (
        <PageSection
          id="badges-friends"
          title={t("profile.sections.badgesAndFriends")}
        >
          <ListGroup>
            {cpss ? (
              <ListRow
                href={profileRoutes.badges}
                icon={<Medal />}
                tone="gold"
                title={t("profile.rows.badges")}
                details={t("profile.details.badges", {
                  earned: counts.badges,
                  total: BADGES.length,
                })}
              />
            ) : null}
            <ListRow
              href={profileRoutes.friends}
              icon={<UsersRound />}
              title={t("profile.rows.friends")}
              details={[
                tn("profile.counts.friends", counts.friends),
                counts.friendRequests
                  ? tn("profile.counts.requests", counts.friendRequests)
                  : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            />
            {cpss ? (
              <ListRow
                href={profileRoutes.partner}
                icon={<HeartHandshake />}
                title={t("profile.rows.partner")}
                details="One friend who sees your week and nudges you"
              />
            ) : null}
            {user.username ? (
              <ListRow
                href={profileRoutes.publicProfile(user.username)}
                icon={<UserRound />}
                title={t("profile.rows.publicProfile")}
                details={t("profile.details.visibleTo", { audience })}
              />
            ) : null}
          </ListGroup>
        </PageSection>
      ) : null}

      {/* Reviewers and admins only (each admin page checks the role again). */}
      {hub && isStaffRole(user.role) ? (
        <PageSection id="admin" title={t("profile.sections.admin")}>
          <ListGroup>
            <ListRow
              href="/admin"
              icon={<ShieldCheck />}
              tone="primary"
              title={t("profile.rows.admin")}
              details={
                isAdminRole(user.role)
                  ? t("profile.details.adminAll")
                  : t("profile.details.adminStaff")
              }
            />
          </ListGroup>
        </PageSection>
      ) : null}

      {group === "settings" ? (
        <PageSection id="settings" title={t("profile.sections.settings")}>
          <ListGroup>
            <ListRow
              href={profileRoutes.appearance}
              icon={<Palette />}
              title={t("profile.rows.appearance")}
              details={<AppearanceDetail />}
            />
            <ListRow
              href={profileRoutes.notifications}
              icon={<BellRing />}
              title={t("profile.rows.notifications")}
              details={pushDetail(user.pushPrefs)}
            />
            {cpss ? (
              <ListRow
                href={profileRoutes.league}
                icon={<Trophy />}
                title={t("profile.rows.league")}
                details={
                  user.leagueHidden
                    ? t("profile.details.leagueHidden")
                    : t("profile.details.leagueShown")
                }
              />
            ) : null}
            <ListRow
              href={profileRoutes.privacy}
              icon={<Shield />}
              title={t("profile.rows.privacy")}
              details={t(
                user.showCertificate
                  ? "profile.details.privacyWithCertificate"
                  : "profile.details.privacy",
                { audience },
              )}
            />
            <ListRow
              href={profileRoutes.language}
              icon={<Languages />}
              title={t("profile.rows.language")}
              details={LOCALE_INFO[user.language].nativeName}
            />
            <ListRow
              href={profileRoutes.account}
              icon={<UserCog />}
              title={t("profile.rows.account")}
              details={t("profile.details.account")}
            />
          </ListGroup>
        </PageSection>
      ) : null}

      {group === "support" ? (
        <>
          <PageSection id="help" title={t("profile.sections.help")}>
            <ListGroup>
              <ListRow
                href={profileRoutes.help}
                icon={<CircleHelp />}
                title={t("profile.rows.helpFaq")}
                details={t("profile.details.helpFaq")}
              />
              <ListRow
                href="/guide"
                icon={<Compass />}
                title="A quick tour"
                details="What StudyHub does, in five short screens"
              />
              <ListRow
                href={profileRoutes.contact()}
                icon={<Mail />}
                title={t("profile.rows.contact")}
                details={t("profile.details.contact")}
              />
              <ListRow
                href={profileRoutes.contact("feature")}
                icon={<Lightbulb />}
                title={t("profile.rows.requestFeature")}
                details={t("profile.details.requestFeature")}
              />
              <ListRow
                href={profileRoutes.messages}
                icon={<MessagesSquare />}
                title={t("profile.rows.messages")}
                details={messagesDetail}
              />
              <ListRow
                href={profileRoutes.whatsNew}
                icon={<Megaphone />}
                title={t("profile.rows.whatsNew")}
                details={t("profile.details.whatsNew")}
              />
              <ShareRow />
            </ListGroup>
          </PageSection>

          <PageSection id="legal" title={t("profile.sections.legal")}>
            <ListGroup>
              <ListRow
                href="/privacy"
                icon={<ShieldCheck />}
                title={t("profile.rows.privacyPolicy")}
                details={t("profile.details.privacyPolicy")}
              />
              <ListRow
                href="/terms"
                icon={<FileText />}
                title={t("profile.rows.terms")}
                details={t("profile.details.terms")}
              />
            </ListGroup>
          </PageSection>
        </>
      ) : null}

      {hub ? (
        <PageSection id="about" title={t("profile.sections.about")}>
          <ListGroup>
            <ListRow
              href={profileRoutes.about}
              icon={<Info />}
              title={t("profile.rows.about")}
              details={t("profile.details.about")}
            />
          </ListGroup>
        </PageSection>
      ) : null}

      {hub ? (
        <>
          <SignOutForm className="mt-10">
            <Button
              type="submit"
              variant="outline"
              size="lg"
              className="w-full"
            >
              <LogOut aria-hidden />
              {t("profile.signOut")}
            </Button>
          </SignOutForm>
          <p className="mt-4 text-center text-sm text-muted-foreground">
            {versionLine()}
          </p>
        </>
      ) : null}
    </>
  );
}

function pushDetail(prefs: PushPrefs): string {
  const on = PUSH_SWITCHES.filter((s) => prefs[s.key]).length;
  return on === 0
    ? t("profile.details.pushAllOff")
    : on === PUSH_SWITCHES.length
      ? t("profile.details.pushAllOn")
      : t("profile.details.pushSome", { on, total: PUSH_SWITCHES.length });
}
