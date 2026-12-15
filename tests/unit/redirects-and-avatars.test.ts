import { test } from "node:test";
import assert from "node:assert/strict";

import { safeNextPath } from "@/lib/safe-path";
import { isOwnAvatarUrl } from "@/lib/profile/avatar-url";

test("safeNextPath keeps our own paths", () => {
  assert.equal(safeNextPath("/profile"), "/profile");
  assert.equal(safeNextPath("/reset-password"), "/reset-password");
  assert.equal(safeNextPath("/standards/ss01/lessons/2?x=1#card-3"), "/standards/ss01/lessons/2?x=1#card-3");
});

test("safeNextPath refuses every way out to another site (open redirect)", () => {
  for (const bad of [
    "//evil.com",
    "/\\evil.com",
    "/\\/evil.com",
    "\\\\evil.com",
    "/\t/evil.com",
    "/\n/evil.com",
    "https://evil.com",
    "javascript:alert(1)",
    "evil.com",
    "",
    "/%0a/evil.com".replace("%0a", "\n"),
  ]) {
    const out = safeNextPath(bad, "/fallback");
    assert.equal(out, "/fallback", `should refuse ${JSON.stringify(bad)}`);
    // And whatever comes back stays on our origin.
    assert.equal(new URL(out, "https://app.example").origin, "https://app.example");
  }
  assert.equal(safeNextPath(undefined), "/");
  assert.equal(safeNextPath(42 as unknown), "/");
});

test("isOwnAvatarUrl accepts only our avatars bucket", () => {
  const base = "https://abc.supabase.co";
  const id = "30536f9d-fbf9-4ad4-a601-fc829f3ec673";
  assert.ok(isOwnAvatarUrl(`${base}/storage/v1/object/public/avatars/${id}/1765.webp`, base));
  assert.ok(isOwnAvatarUrl(`${base}/storage/v1/object/public/avatars/${id}/photo.jpg?t=1`, base));
  assert.ok(!isOwnAvatarUrl("https://evil.example/pixel.png", base));
  assert.ok(!isOwnAvatarUrl(`https://evil.example/storage/v1/object/public/avatars/${id}/a.png`, base));
  assert.ok(!isOwnAvatarUrl(`${base}/storage/v1/object/public/feedback/${id}/a.png`, base));
  assert.ok(!isOwnAvatarUrl(`${base}/storage/v1/object/public/avatars/${id}/../x/a.png`, base));
  assert.ok(!isOwnAvatarUrl(`${base}.evil.com/storage/v1/object/public/avatars/${id}/a.png`, base));
  assert.ok(!isOwnAvatarUrl(null, base));
  assert.ok(!isOwnAvatarUrl(`${base}/storage/v1/object/public/avatars/${id}/a.png`, undefined));
});
