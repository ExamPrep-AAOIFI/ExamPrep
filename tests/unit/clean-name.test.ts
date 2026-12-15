import assert from "node:assert/strict";
import { test } from "node:test";

import { cleanName } from "@/lib/clean-name";

test("direction overrides and control characters are removed", () => {
  assert.equal(cleanName("Ali \u202egnp.exe\u202c"), "Ali gnp.exe");
  assert.equal(cleanName("\u2066Sara\u2069"), "Sara");
  assert.equal(cleanName("Tab\there\nnewline"), "Tab here newline");
});

test("Arabic and ordinary names are kept", () => {
  assert.equal(cleanName("  محمد   علي "), "محمد علي");
  assert.equal(cleanName("Nur Aisyah"), "Nur Aisyah");
});
