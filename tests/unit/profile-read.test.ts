import assert from "node:assert/strict";
import { test } from "node:test";

import { readProfile } from "@/lib/auth/read-profile";

type Reply = { data: unknown; error: { code?: string; message?: string } | null };

/** A stand-in for the Supabase client that answers each read in turn. */
function fakeClient(replies: Reply[]) {
  let calls = 0;
  const query = {
    select: () => query,
    eq: () => query,
    maybeSingle: async () => replies[Math.min(calls++, replies.length - 1)],
  };
  return { client: { from: () => query } as never, calls: () => calls };
}

test("a profile is returned as read", async () => {
  const { client } = fakeClient([{ data: { role: "admin" }, error: null }]);
  assert.deepEqual(await readProfile(client, "u1"), { role: "admin" });
});

test("one failed read is tried again (an admin stays an admin)", async () => {
  const fake = fakeClient([
    { data: null, error: { message: "fetch failed" } },
    { data: { role: "admin" }, error: null },
  ]);
  assert.deepEqual(await readProfile(fake.client, "u1"), { role: "admin" });
  assert.equal(fake.calls(), 2);
});

test("two failed reads throw instead of pretending there is no profile", async () => {
  const fake = fakeClient([{ data: null, error: { message: "fetch failed" } }]);
  const quiet = console.error;
  console.error = () => {};
  try {
    await assert.rejects(readProfile(fake.client, "u1"), /Couldn't read your profile/);
  } finally {
    console.error = quiet;
  }
});

test("a missing profiles table still counts as no profile", async () => {
  const { client } = fakeClient([{ data: null, error: { code: "42P01" } }]);
  assert.equal(await readProfile(client, "u1"), null);
});
