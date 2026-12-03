import { v } from "convex/values";
import { internalMutation, internalQuery } from "./_generated/server";
import { firstName } from "./lib/auth";
import { daysBetween } from "./lib/dates";
import { automationKindValidator, automationStatusValidator } from "./lib/validators";

/**
 * Idempotent upsert keyed by idempotencyKey. Retries and duplicate n8n
 * deliveries update one row instead of creating new ones, and a "sent"
 * row is never downgraded to "failed" by a late retry.
 */
export const recordEvent = internalMutation({
  args: {
    loanId: v.optional(v.id("loans")),
    kind: automationKindValidator,
    status: automationStatusValidator,
    idempotencyKey: v.string(),
    detail: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("automationEvents")
      .withIndex("by_key", (q) => q.eq("idempotencyKey", args.idempotencyKey))
      .unique();
    if (existing) {
      if (existing.status === "sent") return { duplicate: true };
      await ctx.db.patch(existing._id, {
        status: args.status,
        detail: args.detail,
        attempts: existing.attempts + 1,
        at: Date.now(),
      });
      return { duplicate: true };
    }
    await ctx.db.insert("automationEvents", { ...args, attempts: 1, at: Date.now() });
    return { duplicate: false };
  },
});

export function reminderKey(loanId: string, asOf: string) {
  return `overdue_reminder:${loanId}:${asOf}`;
}

/**
 * Overdue = approved (not yet returned) and endDate before asOf.
 * Returns only what the reminder needs: borrower first name + email, tool name, dates.
 * Loans already reminded for `asOf` are skipped, so a re-run of the daily job is a no-op.
 */
export const overdueLoans = internalQuery({
  args: { asOf: v.string() },
  handler: async (ctx, { asOf }) => {
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_status_end", (q) => q.eq("status", "approved").lt("endDate", asOf))
      .take(200);

    const result = [];
    for (const loan of loans) {
      const already = await ctx.db
        .query("automationEvents")
        .withIndex("by_key", (q) => q.eq("idempotencyKey", reminderKey(loan._id, asOf)))
        .unique();
      if (already?.status === "sent") continue;

      const [tool, borrower] = await Promise.all([ctx.db.get(loan.toolId), ctx.db.get(loan.borrowerId)]);
      if (!tool || !borrower?.email) continue;
      result.push({
        loanId: loan._id,
        toolName: tool.name,
        endDate: loan.endDate,
        daysOverdue: daysBetween(loan.endDate, asOf),
        borrower: { firstName: firstName(borrower.name), email: borrower.email },
      });
    }
    return result;
  },
});

/** Write-back from n8n. loanId arrives as an untrusted string, so normalise it first. */
export const recordReminder = internalMutation({
  args: {
    loanId: v.string(),
    asOf: v.string(),
    status: automationStatusValidator,
    detail: v.optional(v.string()),
  },
  handler: async (ctx, { loanId, asOf, status, detail }) => {
    const id = ctx.db.normalizeId("loans", loanId);
    if (!id || !(await ctx.db.get(id))) return { error: "unknown loan" as const };

    const idempotencyKey = reminderKey(id, asOf);
    const existing = await ctx.db
      .query("automationEvents")
      .withIndex("by_key", (q) => q.eq("idempotencyKey", idempotencyKey))
      .unique();
    if (existing?.status === "sent") return { duplicate: true };
    if (existing) {
      await ctx.db.patch(existing._id, { status, detail, attempts: existing.attempts + 1, at: Date.now() });
      return { duplicate: true };
    }
    await ctx.db.insert("automationEvents", {
      loanId: id,
      kind: "overdue_reminder",
      status,
      idempotencyKey,
      detail,
      attempts: 1,
      at: Date.now(),
    });
    return { duplicate: false };
  },
});
