import assert from "node:assert/strict";
import { test } from "node:test";

import { reportTarget, toAdminReport } from "@/lib/admin/reports";

function report(page_path: string) {
  return toAdminReport({
    id: "00000000-0000-0000-0000-000000000000", user_id: "u", standard: "ss01", lesson: null, card_key: null,
    card_title: null, term_id: null, question_id: null, key_point: null, location_label: "Page", page_path,
    build_id: null, type: "other", message: "m", status: "new", admin_note: null, assigned_to: null,
    created_at: "2026-12-15T00:00:00Z", updated_at: "2026-12-15T00:00:00Z",
  });
}

test("a report's page link stays inside the app", () => {
  assert.equal(reportTarget(report("/standards/ss01/lessons/2")).href, "/standards/ss01/lessons/2");
  for (const bad of ["https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)"]) {
    assert.equal(reportTarget(report(bad)).href, "/standards/ss01", bad);
  }
});
