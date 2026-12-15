import { test } from "node:test";
import assert from "node:assert/strict";

import { addDays, daysBetween, summariseStreaks, todayIn, type ActivityDay } from "@/lib/profile/dates";

const days = (list: string[], minutes = 10): ActivityDay[] => list.map((day) => ({ day, minutes, goal_minutes: 10 }));
const run = (start: string, n: number) => Array.from({ length: n }, (_, i) => addDays(start, i));

test("todayIn follows the student's time zone across midnight", () => {
  const instant = new Date("2026-12-14T16:30:00Z"); // 00:30 on the 15th in Kuala Lumpur
  assert.equal(todayIn("Asia/Kuala_Lumpur", instant), "2026-12-15");
  assert.equal(todayIn("UTC", instant), "2026-12-14");
  assert.equal(todayIn("America/Los_Angeles", instant), "2026-12-14");
  assert.equal(todayIn("Pacific/Kiritimati", new Date("2026-12-14T10:30:00Z")), "2026-12-15"); // UTC+14
  assert.equal(todayIn("Not/AZone", instant), "2026-12-14"); // unknown: UTC
  assert.equal(todayIn(null, instant), "2026-12-14");
});

test("addDays and daysBetween cross months, years and DST", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2028-03-01", -1), "2028-02-29");
  assert.equal(daysBetween("2026-03-28", "2026-03-30"), 2);
  assert.equal(daysBetween("2026-12-15", "2026-12-10"), -5);
});

test("a run of days is a streak; today not yet studied doesn't break it", () => {
  const s = summariseStreaks(days(run("2026-12-10", 5)), "2026-12-15"); // 10..14, nothing today
  assert.equal(s.current, 5);
  assert.equal(s.metToday, false);
  assert.equal(s.best, 5);
  const t = summariseStreaks(days(run("2026-12-10", 6)), "2026-12-15");
  assert.equal(t.current, 6);
  assert.equal(t.metToday, true);
});

test("a missed day without a freeze ends the streak", () => {
  const s = summariseStreaks(days(["2026-12-10", "2026-12-11", "2026-12-13", "2026-12-14"]), "2026-12-14");
  assert.equal(s.current, 2);
  assert.equal(s.best, 2);
  assert.deepEqual(s.freezesUsed, []);
});

test("7 days in a row earn a freeze, which saves one missed day", () => {
  const active = [...run("2026-12-01", 7), "2026-12-09", "2026-12-10"]; // 8 Dec missed
  const s = summariseStreaks(days(active), "2026-12-10");
  assert.deepEqual(s.freezesEarned, ["2026-12-07"]);
  assert.deepEqual(s.freezesUsed, ["2026-12-08"]);
  assert.equal(s.current, 9, "frozen day keeps the streak but isn't counted");
  assert.equal(s.freezes, 0);
});

test("freezes are capped", () => {
  const s = summariseStreaks(days(run("2026-11-01", 30)), "2026-11-30");
  assert.equal(s.freezes, 2);
  assert.equal(s.current, 30);
});

test("zero-minute rows and future rows never count", () => {
  const rows = [...days(["2026-12-13"], 0), ...days(["2026-12-14"]), ...days(["2026-12-20"])];
  const s = summariseStreaks(rows, "2026-12-14");
  assert.equal(s.current, 1);
  assert.deepEqual(s.activeDays, ["2026-12-14"]);
});

test("the daily goal is separate from the streak", () => {
  const s = summariseStreaks([{ day: "2026-12-14", minutes: 3, goal_minutes: 10 }], "2026-12-14");
  assert.equal(s.metToday, true);
  assert.equal(s.goalMetToday, false);
  assert.equal(s.minutesToday, 3);
});
