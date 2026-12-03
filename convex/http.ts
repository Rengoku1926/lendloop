import { httpRouter } from "convex/server";
import { internal } from "./_generated/api";
import { httpAction } from "./_generated/server";
import { isIsoDate, today } from "./lib/dates";
import { SIGNATURE_HEADER, TIMESTAMP_HEADER, verifySignature } from "./lib/hmac";

/**
 * Endpoints n8n calls. Every request must carry a valid HMAC signature over
 * the raw body; anything else gets a 401 with no detail.
 * Base URL: https://<deployment>.convex.site
 */
const http = httpRouter();

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });

async function verifiedBody(req: Request): Promise<Record<string, unknown> | Response> {
  const secret = process.env.LENDLOOP_HMAC_SECRET;
  if (!secret) return json({ error: "not configured" }, 503);

  const raw = await req.text();
  if (raw.length > 64_000) return json({ error: "too large" }, 413);
  const result = await verifySignature(
    secret,
    raw,
    req.headers.get(TIMESTAMP_HEADER),
    req.headers.get(SIGNATURE_HEADER),
  );
  if (!result.ok) {
    console.warn(`rejected n8n call to ${new URL(req.url).pathname}: ${result.reason}`);
    return json({ error: "unauthorized" }, 401);
  }
  try {
    const parsed = JSON.parse(raw || "{}");
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) throw new Error();
    return parsed as Record<string, unknown>;
  } catch {
    return json({ error: "invalid json" }, 400);
  }
}

const str = (x: unknown, max = 500) => (typeof x === "string" ? x.slice(0, max) : undefined);

/** Daily job reads overdue loans. Body: { "asOf"?: "YYYY-MM-DD" } */
http.route({
  path: "/n8n/overdue-loans",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    const body = await verifiedBody(req);
    if (body instanceof Response) return body;
    const asOf = str(body.asOf) ?? today();
    if (!isIsoDate(asOf)) return json({ error: "asOf must be YYYY-MM-DD" }, 400);
    const loans = await ctx.runQuery(internal.automation.overdueLoans, { asOf });
    return json({ asOf, loans });
  }),
});

/**
 * Write-back after a reminder attempt. Idempotent on (loanId, asOf): the key is
 * derived server-side, so a retried or replayed call can't create a duplicate.
 * Body: { loanId, asOf, status: "sent" | "failed", detail? }
 */
http.route({
  path: "/n8n/reminders",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    const body = await verifiedBody(req);
    if (body instanceof Response) return body;
    const loanId = str(body.loanId, 64);
    const asOf = str(body.asOf, 10);
    const status = body.status;
    if (!loanId || !asOf || !isIsoDate(asOf) || (status !== "sent" && status !== "failed")) {
      return json({ error: "expected { loanId, asOf, status: 'sent' | 'failed' }" }, 400);
    }
    const result = await ctx.runMutation(internal.automation.recordReminder, {
      loanId,
      asOf,
      status,
      detail: str(body.detail),
    });
    if ("error" in result) return json(result, 404);
    return json({ ok: true, ...result });
  }),
});

/**
 * n8n error workflow reports failed executions here so they show up on the
 * admin page. Idempotent on executionId. Body: { executionId, workflow, node?, message? }
 */
http.route({
  path: "/n8n/automation-failures",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    const body = await verifiedBody(req);
    if (body instanceof Response) return body;
    const executionId = str(body.executionId, 64);
    if (!executionId) return json({ error: "executionId required" }, 400);
    const detail = [str(body.workflow, 100), str(body.node, 100), str(body.message, 300)]
      .filter(Boolean)
      .join(" — ");
    const result = await ctx.runMutation(internal.automation.recordEvent, {
      kind: "workflow_error",
      status: "failed",
      idempotencyKey: `workflow_error:${executionId}`,
      detail,
    });
    return json({ ok: true, ...result });
  }),
});

export default http;
