#!/usr/bin/env node
// Send an HMAC-signed request to a LendLoop Convex HTTP endpoint, the same way n8n does.
// Usage: LENDLOOP_HMAC_SECRET=... node scripts/signed-request.mjs <site-url>/n8n/overdue-loans '{"asOf":"2026-12-03"}'
import { createHmac } from "node:crypto";

const [url, body = "{}"] = process.argv.slice(2);
const secret = process.env.LENDLOOP_HMAC_SECRET;
if (!url || !secret) {
  console.error("usage: LENDLOOP_HMAC_SECRET=... node scripts/signed-request.mjs <url> [json-body]");
  process.exit(1);
}
const ts = Math.floor(Date.now() / 1000).toString();
const sig = createHmac("sha256", secret).update(`${ts}.${body}`).digest("hex");
const res = await fetch(url, {
  method: "POST",
  headers: {
    "content-type": "application/json",
    "x-lendloop-timestamp": ts,
    "x-lendloop-signature": `sha256=${sig}`,
  },
  body,
});
console.log(res.status, await res.text());
