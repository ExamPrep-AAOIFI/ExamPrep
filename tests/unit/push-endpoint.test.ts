import assert from "node:assert/strict";
import { test } from "node:test";

import { isPushServiceEndpoint } from "@/lib/push/settings";

test("real browser push services are accepted", () => {
  for (const e of [
    "https://fcm.googleapis.com/fcm/send/abc:def",
    "https://updates.push.services.mozilla.com/wpush/v2/gAAAA",
    "https://web.push.apple.com/QGx9",
    "https://wns2-par02p.notify.windows.com/w/?token=BQYAAA",
  ]) assert.equal(isPushServiceEndpoint(e), true, e);
});

test("anything else is refused", () => {
  for (const e of [
    "http://fcm.googleapis.com/fcm/send/x",
    "https://evil.example/fcm.googleapis.com",
    "https://fcm.googleapis.com.evil.example/x",
    "https://notify.windows.com/x",
    "https://fcm.googleapis.com:8443/x",
    "https://user:pw@fcm.googleapis.com/x",
    "https://169.254.169.254/latest",
    "https://localhost/x",
    "not a url",
  ]) assert.equal(isPushServiceEndpoint(e), false, e);
});
