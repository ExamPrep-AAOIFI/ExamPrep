import assert from "node:assert/strict";
import { test } from "node:test";

import { accountLink, LINK_WARNING, readyMessage } from "@/lib/admin/account-help-labels";

test("account links go to our own callback with the token hash", () => {
  const reset = new URL(accountLink("https://studyhub.example", "abc123", "recovery"));
  assert.equal(reset.origin, "https://studyhub.example");
  assert.equal(reset.pathname, "/auth/callback");
  assert.equal(reset.searchParams.get("token_hash"), "abc123");
  assert.equal(reset.searchParams.get("type"), "recovery");
  assert.equal(reset.searchParams.get("next"), "/reset-password");

  const login = new URL(accountLink("https://studyhub.example", "x/y+z", "magiclink"));
  assert.equal(login.searchParams.get("token_hash"), "x/y+z");
  assert.equal(login.searchParams.get("type"), "magiclink");
  assert.equal(login.searchParams.get("next"), null);
});

test("the ready message has a subject, the link, the expiry and a sign-off", () => {
  const link = "https://studyhub.example/auth/callback?token_hash=t&type=recovery";
  const reset = readyMessage("recovery", link, "Aisha");
  assert.match(reset, /^Subject: Reset your StudyHub password\n/);
  assert.match(reset, /Hello Aisha,/);
  assert.ok(reset.includes(link));
  assert.match(reset, /expires in about 1 hour/);
  assert.match(reset, /If you didn't ask for this, you can ignore this email\./);
  assert.match(reset, /The StudyHub team$/);

  const login = readyMessage("magiclink", link, "  ");
  assert.match(login, /^Subject: Your StudyHub login link\n/);
  assert.match(login, /\nHello,\n/);
  assert.match(login, /to log in:/);
  assert.match(LINK_WARNING, /Expires in about 1 hour/);
});
