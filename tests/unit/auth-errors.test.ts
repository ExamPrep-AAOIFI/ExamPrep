import assert from "node:assert/strict";
import { test } from "node:test";

import { AuthApiError, AuthWeakPasswordError } from "@supabase/supabase-js";

import { friendlyAuthError } from "@/lib/auth/errors";

test("a password known from data leaks gets its own message", () => {
  const message = friendlyAuthError(new AuthWeakPasswordError("weak", 422, ["pwned"]));
  assert.match(message, /data leak/);
});

test("other weak passwords keep the general message", () => {
  const message = friendlyAuthError(new AuthWeakPasswordError("weak", 422, ["length"]));
  assert.match(message, /too weak/);
});

test("raw error text is never shown", () => {
  const message = friendlyAuthError(new AuthApiError("internal detail", 500, "unexpected_failure"));
  assert.equal(message, "Something went wrong. Please try again.");
});
