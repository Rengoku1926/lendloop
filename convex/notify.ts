import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalAction, internalQuery } from "./_generated/server";
import { firstName } from "./lib/auth";
import { signatureHeaders } from "./lib/hmac";

const MAX_ATTEMPTS = 5;
const eventValidator = v.union(
  v.literal("requested"),
  v.literal("approved"),
  v.literal("declined"),
  v.literal("cancelled"),
  v.literal("returned"),
);

/** Exponential backoff: 30s, 1m, 2m, 4m. */
const backoffMs = (attempt: number) => 30_000 * 2 ** (attempt - 1);

export const payloadData = internalQuery({
  args: { loanId: v.id("loans") },
  handler: async (ctx, { loanId }) => {
    const loan = await ctx.db.get(loanId);
    if (!loan) return null;
    const [tool, borrower, lender] = await Promise.all([
      ctx.db.get(loan.toolId),
      ctx.db.get(loan.borrowerId),
      ctx.db.get(loan.lenderId),
    ]);
    if (!tool || !borrower || !lender) return null;
    return { loan, toolName: tool.name, borrower, lender };
  },
});

/**
 * Sends a signed loan event to the n8n webhook.
 * eventId = `${loanId}:${event}` is stable across retries, so n8n (and our
 * automationEvents table) can dedupe. Failures are retried with backoff and
 * the final outcome is recorded either way — never silent.
 */
export const sendLoanEvent = internalAction({
  args: { loanId: v.id("loans"), event: eventValidator, attempt: v.number() },
  handler: async (ctx, { loanId, event, attempt }) => {
    const eventId = `request_notification:${loanId}:${event}`;
    const record = (status: "sent" | "failed", detail?: string) =>
      ctx.runMutation(internal.automation.recordEvent, {
        loanId,
        kind: "request_notification",
        status,
        idempotencyKey: eventId,
        detail,
      });

    const url = process.env.N8N_LOAN_EVENT_WEBHOOK_URL;
    const secret = process.env.LENDLOOP_HMAC_SECRET;
    if (!url || !secret) {
      await record("failed", "N8N_LOAN_EVENT_WEBHOOK_URL / LENDLOOP_HMAC_SECRET not set");
      return;
    }

    const data = await ctx.runQuery(internal.notify.payloadData, { loanId });
    if (!data) return;

    // The lender hears about new/cancelled requests; the borrower hears about decisions.
    const toLender = event === "requested" || event === "cancelled";
    const recipient = toLender ? data.lender : data.borrower;
    const counterparty = toLender ? data.borrower : data.lender;
    if (!recipient.email) {
      await record("failed", "recipient has no email on file");
      return;
    }

    // Data minimisation: first names, one email, tool name and dates. No IDs of users,
    // no descriptions, no counterparty email.
    const body = JSON.stringify({
      eventId,
      event,
      occurredAt: new Date().toISOString(),
      loan: { id: loanId, status: data.loan.status, startDate: data.loan.startDate, endDate: data.loan.endDate },
      tool: { name: data.toolName },
      recipient: { firstName: firstName(recipient.name), email: recipient.email },
      counterparty: { firstName: firstName(counterparty.name) },
    });

    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json", ...(await signatureHeaders(secret, body)) },
        body,
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) throw new Error(`n8n responded ${res.status}`);
      await record("sent", `delivered (attempt ${attempt})`);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (attempt < MAX_ATTEMPTS) {
        await record("failed", `attempt ${attempt} failed: ${message}; retrying`);
        await ctx.scheduler.runAfter(backoffMs(attempt), internal.notify.sendLoanEvent, {
          loanId,
          event,
          attempt: attempt + 1,
        });
      } else {
        await record("failed", `gave up after ${attempt} attempts: ${message}`);
      }
    }
  },
});
