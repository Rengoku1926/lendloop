import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import { mutation, query } from "./_generated/server";
import { audit } from "./lib/audit";
import { requireAdmin } from "./lib/auth";

export const users = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const users = await ctx.db.query("users").take(500);
    return await Promise.all(
      users.map(async (u) => {
        const tools = await ctx.db
          .query("tools")
          .withIndex("by_owner", (q) => q.eq("ownerId", u._id))
          .collect();
        return {
          _id: u._id,
          name: u.name,
          role: u.role,
          trustedLender: u.trustedLender,
          listings: tools.filter((t) => !t.removedAt).length,
        };
      }),
    );
  },
});

export const setTrustedLender = mutation({
  args: { userId: v.id("users"), trusted: v.boolean() },
  handler: async (ctx, { userId, trusted }) => {
    const admin = await requireAdmin(ctx);
    const user = await ctx.db.get(userId);
    if (!user) throw new ConvexError("User not found.");
    if (user.trustedLender === trusted) return;
    await ctx.db.patch(userId, { trustedLender: trusted });
    await audit(ctx, admin, trusted ? "user.trusted" : "user.untrusted", "user", userId,
      `${trusted ? "Marked" : "Unmarked"} ${user.name.split(" ")[0]} as a Trusted Lender`);
  },
});

/** Failed automation runs so nothing fails silently: surfaced on the admin page. */
export const recentFailures = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const events = await ctx.db
      .query("automationEvents")
      .withIndex("by_status", (q) => q.eq("status", "failed"))
      .order("desc")
      .take(25);
    return events.map((e) => ({
      _id: e._id,
      kind: e.kind,
      detail: e.detail,
      attempts: e.attempts,
      at: e.at,
      loanId: e.loanId,
      retryable: e.kind === "request_notification" && e.idempotencyKey.startsWith("request_notification:"),
    }));
  },
});

const DAY = 86_400_000;

/** Audit trail, newest first, with actor names resolved. Optional filter by action prefix. */
export const auditLog = query({
  args: { prefix: v.optional(v.string()), limit: v.optional(v.number()) },
  handler: async (ctx, { prefix, limit = 150 }) => {
    await requireAdmin(ctx);
    const rows = await ctx.db.query("auditLog").withIndex("by_at").order("desc").take(Math.min(limit, 500));
    const filtered = prefix ? rows.filter((r) => r.action.startsWith(prefix)) : rows;
    const names = new Map<string, string>();
    for (const r of filtered) {
      if (r.actorId && !names.has(r.actorId)) names.set(r.actorId, (await ctx.db.get(r.actorId))?.name ?? "Deleted user");
    }
    return filtered.map((r) => ({
      _id: r._id,
      at: r.at,
      action: r.action,
      actor: r.actor,
      actorName: r.actorId ? names.get(r.actorId)! : "System",
      targetType: r.targetType,
      summary: r.summary,
    }));
  },
});

/** Delivery health for the last 7 days, like a small Datadog panel for the n8n integration. */
export const automationHealth = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const since = Date.now() - 7 * DAY;
    const events = (await ctx.db.query("automationEvents").order("desc").take(1000)).filter((e) => e.at >= since);
    const byKind = (kind: string) => {
      const list = events.filter((e) => e.kind === kind);
      const sent = list.filter((e) => e.status === "sent").length;
      return { total: list.length, sent, failed: list.length - sent };
    };
    const sent = events.filter((e) => e.status === "sent").length;
    const days = Array.from({ length: 7 }, (_, i) => {
      const start = new Date(Date.now() - (6 - i) * DAY);
      start.setUTCHours(0, 0, 0, 0);
      const end = start.getTime() + DAY;
      const inDay = events.filter((e) => e.at >= start.getTime() && e.at < end);
      return { day: start.toISOString().slice(0, 10), sent: inDay.filter((e) => e.status === "sent").length, failed: inDay.filter((e) => e.status === "failed").length };
    });
    return {
      total: events.length,
      successRate: events.length ? sent / events.length : null,
      retried: events.filter((e) => e.attempts > 1).length,
      notifications: byKind("request_notification"),
      reminders: byKind("overdue_reminder"),
      workflowErrors: byKind("workflow_error").total,
      days,
    };
  },
});

/**
 * Re-send a failed loan notification. Only request_notification events can be retried
 * (reminders re-run on the next daily schedule). The idempotency key is reused, so a
 * late success from the original attempt and this retry still collapse into one row.
 */
export const retryNotification = mutation({
  args: { eventId: v.id("automationEvents") },
  handler: async (ctx, { eventId }) => {
    const admin = await requireAdmin(ctx);
    const event = await ctx.db.get(eventId);
    if (!event || event.kind !== "request_notification" || !event.loanId) throw new ConvexError("Only loan notifications can be retried.");
    if (event.status === "sent") throw new ConvexError("This notification was already delivered.");
    const [, loanId, loanEvent] = event.idempotencyKey.split(":");
    const allowed = ["requested", "approved", "declined", "cancelled", "returned"] as const;
    const kind = allowed.find((k) => k === loanEvent);
    if (!kind || loanId !== event.loanId) throw new ConvexError("This event can't be retried.");
    await ctx.db.patch(eventId, { detail: "Manual retry queued by an admin" });
    await ctx.scheduler.runAfter(0, internal.notify.sendLoanEvent, { loanId: event.loanId, event: kind, attempt: 1 });
    await audit(ctx, admin, "automation.retried", "automation", eventId, `Re-sent the “${kind}” notification`);
  },
});

/** AI assistant usage for the last 7 days: outcomes, tokens, latency. Metadata only. */
export const aiUsage = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const since = Date.now() - 7 * DAY;
    const rows = (await ctx.db.query("aiRequests").withIndex("by_at", (q) => q.gte("at", since)).order("desc").take(1000));
    const ok = rows.filter((r) => r.status === "ok");
    const latencies = ok.map((r) => r.latencyMs ?? 0).sort((a, b) => a - b);
    const p = (q: number) => (latencies.length ? latencies[Math.min(latencies.length - 1, Math.floor(q * latencies.length))] : null);
    const byStatus: Record<string, number> = {};
    for (const r of rows) byStatus[r.status] = (byStatus[r.status] ?? 0) + 1;
    return {
      total: rows.length,
      byStatus,
      inputTokens: rows.reduce((s, r) => s + (r.inputTokens ?? 0), 0),
      outputTokens: rows.reduce((s, r) => s + (r.outputTokens ?? 0), 0),
      p50: p(0.5),
      p95: p(0.95),
      recent: rows.slice(0, 12).map((r) => ({ _id: r._id, at: r.at, status: r.status, reason: r.reason, latencyMs: r.latencyMs })),
    };
  },
});
