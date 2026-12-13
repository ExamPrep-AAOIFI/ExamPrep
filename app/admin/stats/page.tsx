import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AdminHeader, AdminNotice, StatTile } from "@/components/admin/admin-ui";
import { BarChart } from "@/components/admin/bar-chart";
import { PageSection, PageShell } from "@/components/ui/page";
import { requireAdmin } from "@/lib/admin/auth";
import { getStats, type StatsDay } from "@/lib/admin/insights";
import { adminRoutes } from "@/lib/admin/routes";
import { STATS_PERIODS } from "@/lib/admin/settings";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

import { AdminLoading } from "../loading-text";

export const metadata: Metadata = { title: "Stats" };

export default function StatsPage({ searchParams }: PageProps<"/admin/stats">) {
  return (
    <PageShell>
      <Suspense fallback={<AdminLoading />}>
        <Stats searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}

const pct = (v: number | null) => (v == null ? "—" : `${Math.round(v * 100)}%`);

function dayLabel(day: string) {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}

function series(days: StatsDay[], pick: (d: StatsDay) => number | null) {
  return days.map((d) => ({ key: d.day, label: dayLabel(d.day), value: pick(d) }));
}

async function Stats({ searchParams }: Pick<PageProps<"/admin/stats">, "searchParams">) {
  await requireAdmin();
  const asked = Number((await searchParams).days);
  const days = (STATS_PERIODS as readonly number[]).includes(asked) ? asked : 30;

  const header = (
    <AdminHeader
      back={{ href: adminRoutes.home, label: "Admin" }}
      title="Stats"
      description="Days are UTC. Active means studied or took a quiz that day."
    />
  );
  if (!getSupabaseEnv()) {
    return (
      <>
        {header}
        <div className="mt-6">
          <AdminNotice>Stats aren&apos;t available: Supabase is not set up.</AdminNotice>
        </div>
      </>
    );
  }
  const stats = await getStats(await createClient(), days);

  return (
    <>
      {header}
      <nav aria-label="Period" className="mt-6">
        <ul className="flex flex-wrap gap-2">
          {STATS_PERIODS.map((p) => (
            <li key={p}>
              <Link
                href={adminRoutes.stats({ days: String(p) })}
                aria-current={p === days ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium transition-colors",
                  p === days
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-foreground hover:border-primary/40",
                )}
              >
                Last {p} days
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {!stats ? (
        <div className="mt-6">
          <AdminNotice>
            Could not load stats. Run the migration 20261219000000_insights.sql in the Supabase SQL Editor, then reload.
          </AdminNotice>
        </div>
      ) : (
        <>
          <PageSection id="totals" title={`Last ${days} days`}>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              <StatTile value={stats.totals.signups} label="Sign-ups" />
              <StatTile value={stats.totals.activeUsers} label="Active users" hint="At least once in the period" />
              <StatTile value={stats.totals.lessonsPassed} label="Lessons passed" />
              <StatTile value={stats.totals.quizzesTaken} label="Quizzes taken" />
              <StatTile value={pct(stats.totals.averageScore)} label="Average score" />
              <StatTile value={pct(stats.totals.passRate)} label="Quizzes passed" />
            </div>
          </PageSection>
          <PageSection id="charts" title="Per day">
            <div className="grid gap-4 lg:grid-cols-2">
              <BarChart title="Daily active users" data={series(stats.days, (d) => d.activeUsers)} />
              <BarChart
                title="Weekly active users"
                description="Active in the 7 days up to each day"
                data={series(stats.days, (d) => d.weeklyActiveUsers)}
              />
              <BarChart title="Sign-ups" description={`${stats.totals.signups} in total`} data={series(stats.days, (d) => d.signups)} />
              <BarChart
                title="Lessons passed"
                description={`${stats.totals.lessonsPassed} in total`}
                data={series(stats.days, (d) => d.lessonsPassed)}
              />
              <BarChart
                title="Quizzes taken"
                description={`${stats.totals.quizzesTaken} in total`}
                data={series(stats.days, (d) => d.quizzesTaken)}
              />
              <BarChart
                title="Average quiz score"
                description="Days without quizzes are empty"
                data={series(stats.days, (d) => d.averageScore)}
                format={(v) => `${Math.round(v * 100)}%`}
                max={1}
              />
            </div>
          </PageSection>
        </>
      )}
    </>
  );
}
