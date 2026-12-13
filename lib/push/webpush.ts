import "server-only";

import { createECDH, createPrivateKey, hkdfSync, randomBytes, sign, createCipheriv } from "node:crypto";

/*
 * Web Push without a library: message encryption (RFC 8291, aes128gcm) and
 * VAPID (RFC 8292), with node:crypto only. The usual npm package is
 * MPL-2.0, which our dependency rules ask us not to add without asking.
 */

const b64u = (buf: Buffer | Uint8Array) => Buffer.from(buf).toString("base64url");
const fromB64u = (s: string) => Buffer.from(s, "base64url");

export type PushTarget = { endpoint: string; p256dh: string; auth: string };
export type VapidKeys = { publicKey: string; privateKey: string; subject: string };

/** The encrypted body for one subscription (RFC 8291 §4, a single record). */
export function encryptPayload(payload: Buffer, target: Pick<PushTarget, "p256dh" | "auth">): Buffer {
  const uaPublic = fromB64u(target.p256dh);
  const authSecret = fromB64u(target.auth);
  if (uaPublic.length !== 65 || authSecret.length < 16) throw new Error("Invalid subscription keys");
  const local = createECDH("prime256v1");
  local.generateKeys();
  const asPublic = local.getPublicKey();
  const shared = local.computeSecret(uaPublic);
  const salt = randomBytes(16);
  const keyInfo = Buffer.concat([Buffer.from("WebPush: info\0"), uaPublic, asPublic]);
  const ikm = Buffer.from(hkdfSync("sha256", shared, authSecret, keyInfo, 32));
  const cek = Buffer.from(hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: aes128gcm\0"), 16));
  const nonce = Buffer.from(hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: nonce\0"), 12));
  const cipher = createCipheriv("aes-128-gcm", cek, nonce);
  // 0x02: the last (and only) record.
  const body = Buffer.concat([cipher.update(Buffer.concat([payload, Buffer.from([2])])), cipher.final(), cipher.getAuthTag()]);
  const rs = Buffer.alloc(4);
  rs.writeUInt32BE(4096);
  return Buffer.concat([salt, rs, Buffer.from([asPublic.length]), asPublic, body]);
}

/** A signed VAPID JWT for the push service's origin (valid 12 hours). */
export function vapidToken(endpoint: string, keys: VapidKeys, now = Date.now()): string {
  const pub = fromB64u(keys.publicKey);
  if (pub.length !== 65) throw new Error("Invalid VAPID public key");
  const key = createPrivateKey({
    key: { kty: "EC", crv: "P-256", d: keys.privateKey, x: b64u(pub.subarray(1, 33)), y: b64u(pub.subarray(33, 65)) },
    format: "jwk",
  });
  const header = b64u(Buffer.from(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = b64u(
    Buffer.from(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: keys.subject })),
  );
  const signature = sign("sha256", Buffer.from(`${header}.${claims}`), { key, dsaEncoding: "ieee-p1363" });
  return `${header}.${claims}.${b64u(signature)}`;
}

export type SendResult = { ok: true } | { ok: false; gone: boolean; status: number };

/** Sends one push. `gone` means the subscription no longer exists (delete it). */
export async function sendPush(target: PushTarget, payload: object, keys: VapidKeys, ttlSeconds: number): Promise<SendResult> {
  const body = encryptPayload(Buffer.from(JSON.stringify(payload)), target);
  const response = await fetch(target.endpoint, {
    method: "POST",
    headers: {
      TTL: String(ttlSeconds),
      Urgency: "normal",
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      Authorization: `vapid t=${vapidToken(target.endpoint, keys)}, k=${keys.publicKey}`,
    },
    body: new Uint8Array(body),
  });
  if (response.ok) return { ok: true };
  return { ok: false, gone: response.status === 404 || response.status === 410, status: response.status };
}
