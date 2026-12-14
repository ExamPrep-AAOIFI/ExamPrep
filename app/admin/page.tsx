import { Activity, Award, KeyRound, CalendarRange, ChartColumn, CircleHelp, ClipboardCheck, Download, Eye, Flag, GitPullRequest, Inbox, Megaphone, PencilLine, Users } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";

import { AdminHeader, AdminNotice, StatTile } from "@/components/admin/admin-ui";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { PageSection, PageShell } from "@/components/ui/page";
import { requireStaff } from "@/lib/admin/auth";
import { getOverview } from "@/lib/admin/data";
import { githubTokenWarning } from "@/lib/admin/github";
import type { TokenWarning } from "@/lib/admin/github-token";
import { readAppStatus } from "@/lib/app-status";
import { isAdminRole } from "@/lib/admin/roles";
import { adminRoutes } from "@/lib/admin/routes";
import { APP_VERSION, BUILD_DATE, BUILD_ID } from "@/lib/legal";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

import { AdminLoading } from "./loading-text";

export const metadata: Metadata = { title: { absolute: "Admin · StudyHub" } };

export default function AdminHomePage() {
  return (
    <PageShell>
      <Suspense fallback={<AdminLoading />}>
        <AdminHome />
      </Suspense>
    </PageShell>
  );
}

async function AdminHome() {
  const user = await requireStaff();
  const admin = isAdminRole(user.role);
  const overview = getSupabaseEnv() ? await getOverview(await createClient()) : null;
  const n = (v: number | null | undefined) => (v == null ? "—" : v);
  // Token expiry and the keep-awake job matter to admins only.
  const [tokenWarning, keepalive] = admin
    ? await Promise.all([githubTokenWarning(), readAppStatus<{ at: string }>("keepalive")])
    : [null, null];

  return (
    <>
      <AdminHeader
        back={{ href: "/profile", label: "Profile" }}
        title="Admin"
        description={admin ? "Signed in as an admin." : "Signed in as a reviewer."}
      />

      {!overview ? (
        <div className="mt-6">
          <AdminNotice>
            The admin area isn&apos;t set up yet. Run the admin migration
            (supabase/migrations/20261217000000_admin.sql) in the Supabase SQL
            Editor, then reload.
          </AdminNotice>
        </div>
      ) : null}

      {tokenWarning ? (
        <div className="mt-6">
          <TokenNotice warning={tokenWarning} />
        </div>
      ) : null}

      <PageSection id="overview" title="Overview">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          <StatTile
            href={adminRoutes.reports({ status: "new" })}
            value={n(overview?.newReports)}
            label="New reports"
            highlight={Boolean(overview?.newReports)}
          />
          <StatTile
            href={adminRoutes.reports({ mine: "1" })}
            value={n(overview?.assignedToMe)}
            label="Assigned to me"
            hint="New or checking"
            highlight={Boolean(overview?.assignedToMe)}
          />
          <StatTile
            href={adminRoutes.inbox({ status: "new" })}
            value={n(overview?.newMessages)}
            label="New messages"
            hint={overview && overview.newMessages == null ? "Run the Contact us migration" : undefined}
            highlight={Boolean(overview?.newMessages)}
          />
          <StatTile
            href={adminRoutes.edits()}
            value={n(overview?.editsWaiting)}
            label="Edits waiting for review"
            hint={overview && overview.editsWaiting == null ? "Run the content edits migration" : undefined}
            highlight={Boolean(overview?.editsWaiting)}
          />
          {admin ? (
            <StatTile href={adminRoutes.users()} value={n(overview?.users)} label="Users" />
          ) : null}
          {admin ? (
            <StatTile
              href={adminRoutes.announcements}
              value={n(overview?.liveAnnouncements)}
              label="Live announcements"
            />
          ) : null}
        </div>
      </PageSection>

      <PageSection id="manage" title="Manage">
        <ListGroup>
          <ListRow
            href={adminRoutes.reports()}
            icon={<Flag />}
            tone="primary"
            title="Reports"
            details="Problems students reported · filter, assign, resolve"
          />
          <ListRow
            href={adminRoutes.inbox()}
            icon={<Inbox />}
            tone="primary"
            title="Inbox"
            details="Contact us messages and feature requests · reply in the app"
          />
          <ListRow
            href={adminRoutes.content}
            icon={<PencilLine />}
            tone="soft"
            title="Edit content"
            details="Lessons, key points, terms and quiz questions"
          />
          <ListRow
            href={adminRoutes.edits()}
            icon={<GitPullRequest />}
            tone="soft"
            title="Content edits"
            details="Waiting for review · history"
          />
          <ListRow
            href={adminRoutes.quality()}
            icon={<CircleHelp />}
            tone="soft"
            title="Question quality"
            details="Pass rates, hard and easy questions, common wrong answers"
          />
          {admin ? (
            <>
              <ListRow
                href={adminRoutes.users()}
                icon={<Users />}
                tone="soft"
                title="Users"
                details="Roles, suspension, last activity"
              />
              <ListRow
                href={adminRoutes.announcements}
                icon={<Megaphone />}
                tone="gold"
                title="Announcements"
                details="Create, schedule and preview"
              />
              <ListRow
                href={adminRoutes.stats()}
                icon={<ChartColumn />}
                tone="valid"
                title="Stats"
                details="Sign-ups, active users, quizzes · 7, 30, 90 days"
              />
              <ListRow
                href={adminRoutes.examSettings}
                icon={<ClipboardCheck />}
                tone="soft"
                title="Exam settings"
                details="Mock exam questions, time limit, pass mark"
              />
              <ListRow
                href={adminRoutes.loginHelp}
                icon={<KeyRound />}
                tone="soft"
                title="Can't log in"
                details="People asking for help with their account"
              />
              <ListRow
                href={adminRoutes.examWindows}
                icon={<CalendarRange />}
                tone="soft"
                title="Exam windows"
                details="CPSS sittings and registration deadlines"
              />
              <ListRow
                href={adminRoutes.certificates}
                icon={<Award />}
                tone="gold"
                title="Certificates"
                details="Turn on or off, list, revoke"
              />
              <ListRow
                href={adminRoutes.publish}
                icon={<Eye />}
                tone="gold"
                title="Publishing"
                details="Draft, In review, Published · staff previews"
              />
              <ListRow
                href={adminRoutes.exports}
                icon={<Download />}
                tone="muted"
                title="Exports"
                details="Users, reports and quiz results as CSV"
              />
              <ListRow
                href={adminRoutes.activity()}
                icon={<Activity />}
                tone="muted"
                title="Activity log"
                details="Every admin and reviewer action"
              />
            </>
          ) : null}
        </ListGroup>
      </PageSection>

      {/* The full build id is for staff only; students see "Version 1.0.0". */}
      <p className="mt-10 px-1 text-sm text-muted-foreground">
        Version {APP_VERSION}
        {BUILD_DATE ? ` · built ${new Date(BUILD_DATE).toISOString().slice(0, 16).replace("T", " ")} UTC` : ""}
        <br />
        Build <code className="break-all">{BUILD_ID}</code>
        {admin ? (
          <>
            <br />
            {keepalive ? `Keep-awake last ran ${formatDay(keepalive.value.at)}` : "Keep-awake hasn't run yet"}
          </>
        ) : null}
      </p>
    </>
  );
}

const formatDay = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(iso),
  );

/** Calm warning before the content editor's token expires; an error after. */
function TokenNotice({ warning }: { warning: TokenWarning }) {
  if (warning.kind === "expiring") {
    return (
      <AdminNotice tone="info">
        The GitHub token for the content editor expires on {formatDay(warning.expiresAt)}. Regenerate it and
        update GITHUB_CONTENT_TOKEN in Vercel.
      </AdminNotice>
    );
  }
  return (
    <AdminNotice tone="error">
      {warning.expiresAt
        ? `The GitHub token for the content editor expired on ${formatDay(warning.expiresAt)}.`
        : "GitHub no longer accepts the token for the content editor (it has expired or been revoked)."}{" "}
      Submitting and merging edits won&apos;t work until you regenerate it and update GITHUB_CONTENT_TOKEN in
      Vercel, then redeploy.
    </AdminNotice>
  );
}
