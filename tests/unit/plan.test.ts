import { test } from "node:test";
import assert from "node:assert/strict";

import { buildPlan, mockScheduleFor, phasesFor, remainingTasks, type PlanStandard } from "@/lib/plan/build";

function standard(slug: string, lessons: number, passed = 0, completed = false): PlanStandard {
  return {
    slug,
    label: slug.toUpperCase(),
    title: `Standard ${slug}`,
    module: "m1",
    completed,
    lessons: Array.from({ length: lessons }, (_, i) => ({ position: i + 1, title: `L${i + 1}`, minutes: 20, passed: i < passed })),
  };
}

const base = { dailyGoal: 15, restDay: 5, comingCount: 50, readyPapers: [1, 2, 3] };

test("phases run Learn → Revise → Mock → Final and end on the exam date", () => {
  const phases = phasesFor("2026-12-15", "2027-06-15");
  assert.deepEqual(phases.map((p) => p.id), ["learn", "revise", "mock", "final"]);
  assert.equal(phases[0].start, "2026-12-15");
  assert.equal(phases[3].end, "2027-06-15");
  for (let i = 1; i < phases.length; i++) assert.equal(phases[i].start, phases[i - 1].end, "no gaps");
  for (const p of phases) assert.ok(p.start <= p.end);
});

test("short and past-due plans still give ordered phases", () => {
  for (const exam of ["2026-12-16", "2026-12-15", "2026-12-01"]) {
    const phases = phasesFor("2026-12-15", exam);
    assert.equal(phases.length, 4);
    for (let i = 1; i < phases.length; i++) assert.equal(phases[i].start, phases[i - 1].end);
  }
});

test("remaining tasks skip passed lessons and completed standards, then add the test", () => {
  const tasks = remainingTasks([standard("ss01", 3, 3, true), standard("ss02", 3, 1)]);
  assert.deepEqual(tasks.map((t) => (t.kind === "lesson" ? `${t.slug}:${t.position}` : `${t.slug}:test`)), ["ss02:2", "ss02:3", "ss02:test"]);
});

test("status reflects the time available against the time needed", () => {
  const lots = buildPlan({ ...base, today: "2026-12-15", examDate: "2027-12-15", standards: [standard("ss01", 6)] });
  assert.equal(lots.status, "ahead");
  assert.equal(lots.suggestedDailyGoal, null);
  const tight = buildPlan({ ...base, dailyGoal: 5, today: "2026-12-15", examDate: "2027-01-20", standards: Array.from({ length: 6 }, (_, i) => standard(`s${i}`, 6)) });
  assert.ok(tight.status === "behind" || tight.status === "slightly_behind");
  const done = buildPlan({ ...base, today: "2026-12-15", examDate: "2027-06-15", standards: [standard("ss01", 2, 2, true)] });
  assert.equal(done.status, "done");
  assert.equal(done.lessonsPassed, 2);
  assert.equal(done.lessonsTotal, 2);
});

test("an impossible plan suggests a later window", () => {
  const plan = buildPlan({ ...base, dailyGoal: 20, today: "2026-12-15", examDate: "2026-12-29", standards: Array.from({ length: 20 }, (_, i) => standard(`s${i}`, 6)) });
  assert.equal(plan.status, "behind");
  assert.equal(plan.suggestLaterWindow, true);
});

test("this week's tasks are in pathway order and the mock papers fall in the mock phase", () => {
  const plan = buildPlan({ ...base, today: "2026-12-15", examDate: "2027-06-15", standards: [standard("ss01", 6), standard("ss02", 6)] });
  assert.ok(plan.thisWeek.length >= 1);
  assert.deepEqual(plan.thisWeek, plan.remaining.slice(0, plan.thisWeek.length));
  const mock = plan.phases[2];
  for (const m of plan.mockSchedule) assert.ok(m.date >= mock.start && m.date <= "2027-06-15");
  assert.deepEqual(mockScheduleFor(mock, "2027-06-15", []), []);
});
