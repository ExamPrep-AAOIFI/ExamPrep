import { test } from "node:test";
import assert from "node:assert/strict";

import { csvCell, toCsv } from "@/lib/admin/csv";
import { usernameProblem, USERNAME_PATTERN } from "@/lib/auth/username";
import { leaguePoints } from "@/lib/league/settings";
import { leagueWeek } from "@/lib/league/week";
import { livePoints, LIVE_POINTS_PER_CORRECT, SPEED_BONUS_MAX } from "@/lib/challenge/settings";
import { CERTIFICATE_ID_ALPHABET, CERTIFICATE_ID_PATTERN } from "@/lib/certificates/settings";
import { newCertificateId } from "@/lib/certificates/issue";

test("CSV cells that look like formulas are made safe", () => {
  for (const evil of ["=HYPERLINK(\"http://x\")", "+1+1", "-2+3", "@SUM(A1)", "\t=1", "\r=1"]) {
    const cell = csvCell(evil);
    const inner = cell.startsWith('"') ? cell.slice(1) : cell;
    assert.ok(inner.startsWith("'"), `${JSON.stringify(evil)} → ${cell}`);
  }
  assert.equal(csvCell("plain"), "plain");
  assert.equal(csvCell('say "hi", ok'), '"say ""hi"", ok"');
  assert.equal(csvCell(null), "");
  assert.equal(csvCell("line\nbreak"), '"line\nbreak"');
  assert.equal(csvCell("<script>alert(1)</script>"), "<script>alert(1)</script>");
  assert.equal(csvCell("مرحبا"), "مرحبا");
  const file = toCsv(["a", "b"], [["=1", "x"]]);
  assert.ok(file.startsWith("﻿"));
  assert.ok(file.includes("'=1,x"));
});

test("username pattern: 3–20 letters, numbers or _", () => {
  for (const good of ["abc", "qa_tester_01", "A".repeat(20)]) assert.equal(usernameProblem(good), null, good);
  for (const bad of ["ab", "A".repeat(21), "has space", "émile", "<script>", "a-b", "a.b", "ab\u202e"]) {
    assert.notEqual(usernameProblem(bad), null, bad);
    assert.ok(!USERNAME_PATTERN.test(bad));
  }
});

test("league points add up from the counts", () => {
  const zero = { daily_correct: 0, speed_best: 0, duels: 0, duel_wins: 0, teams: 0, team_wins: 0 };
  assert.equal(leaguePoints(zero), 0);
  assert.equal(leaguePoints({ ...zero, daily_correct: 3 }), 30);
  assert.equal(leaguePoints({ ...zero, duels: 2, duel_wins: 1 }), 2 * 5 + 20);
  assert.equal(leaguePoints({ ...zero, teams: 1, team_wins: 1, speed_best: 12 }), 10 + 10 + 12);
});

test("the league week starts Monday 00:00 Malaysia time", () => {
  // Sunday 15:59 UTC = Sunday 23:59 in KL: still last week.
  const before = leagueWeek(Date.parse("2026-12-13T15:59:00Z"));
  assert.equal(before.start, "2026-12-07");
  // Sunday 16:00 UTC = Monday 00:00 in KL: the new week.
  const after = leagueWeek(Date.parse("2026-12-13T16:00:00Z"));
  assert.equal(after.start, "2026-12-14");
  assert.equal(after.from.toISOString(), "2026-12-13T16:00:00.000Z");
  assert.equal(after.to.toISOString(), "2026-12-20T16:00:00.000Z");
  assert.equal(leagueWeek(Date.parse("2026-12-13T16:00:00Z"), 1).start, "2026-12-07");
  // Across the new year.
  assert.equal(leagueWeek(Date.parse("2027-01-01T04:00:00Z")).start, "2026-12-28");
});

test("live points: 10 for a right answer plus up to 5 for speed", () => {
  assert.equal(livePoints(false, 20_000, 20_000), 0);
  assert.equal(livePoints(true, 20_000, 20_000), LIVE_POINTS_PER_CORRECT + SPEED_BONUS_MAX);
  assert.equal(livePoints(true, 0, 20_000), LIVE_POINTS_PER_CORRECT);
  assert.equal(livePoints(true, -500, 20_000), LIVE_POINTS_PER_CORRECT, "late answers get no bonus");
  assert.equal(livePoints(true, 99_000, 20_000), 15, "never more than the maximum");
  assert.equal(livePoints(true, 10_000, 20_000), 13);
});

test("certificate ids look like SH-XXXX-XXXX without confusable letters", () => {
  const seen = new Set<string>();
  for (let i = 0; i < 500; i++) {
    const id = newCertificateId();
    assert.match(id, CERTIFICATE_ID_PATTERN);
    for (const ch of id.slice(3).replace("-", "")) assert.ok(CERTIFICATE_ID_ALPHABET.includes(ch));
    assert.ok(!/[01IO]/.test(id.slice(3)));
    seen.add(id);
  }
  assert.equal(seen.size, 500);
});
