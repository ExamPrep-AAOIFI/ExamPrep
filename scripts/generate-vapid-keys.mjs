// Prints a new VAPID key pair for Web Push (no packages needed):
//   node scripts/generate-vapid-keys.mjs
// Put the public key in NEXT_PUBLIC_VAPID_PUBLIC_KEY and the private key in
// VAPID_PRIVATE_KEY (server only; never with a NEXT_PUBLIC_ prefix).
import { createECDH } from "node:crypto";

const ecdh = createECDH("prime256v1");
ecdh.generateKeys();
console.log(`NEXT_PUBLIC_VAPID_PUBLIC_KEY=${ecdh.getPublicKey().toString("base64url")}`);
console.log(`VAPID_PRIVATE_KEY=${ecdh.getPrivateKey().toString("base64url")}`);
