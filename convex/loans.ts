import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { internal } from "./_generated/api";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { recentActivity } from "./lib/activity";
import { audit } from "./lib/audit";
import { consume } from "./lib/rateLimit";
import { getViewer, requireAdmin, requireUser } from "./lib/auth";
import { assertLoanRange, overlaps, today } from "./lib/dates";

type LoanEvent = "requested" | "approved" | "declined" | "cancelled" | "returned";

async function notify(ctx: MutationCtx, loanId: Id<"loans">, event: LoanEvent) {
  // Runs after this transaction commits; if the mutation fails, nothing is sent.
  await ctx.scheduler.runAfter(0, internal.notify.sendLoanEvent, { loanId, event, attempt: 1 });
}

async function approvedConflict(
  ctx: Pick<QueryCtx, "db">,
  toolId: Id<"tools">,
  range: { startDate: string; endDate: string },
  excludeId?: Id<"loans">,
) {
  const approved = await ctx.db
    .query("loans")
    .withIndex("by_tool_status", (q) => q.eq("toolId", toolId).eq("status", "approved"))
    .collect();
  return approved.some((l) => l._id !== excludeId && overlaps(l, range));
}

async function loadLoan(ctx: Pick<QueryCtx, "db">, loanId: Id<"loans">) {
  const loan = await ctx.db.get(loanId);
  if (!loan) throw new ConvexError("Request not found.");
  return loan;
}

async function toolName(ctx: Pick<QueryCtx, "db">, loan: Doc<"loans">) {
  const tool = await ctx.db.get(loan.toolId);
  return tool ? `“${tool.name}”` : "a removed tool";
}

/** Shape a loan for the UI with names only (never emails) plus recent automation activity. */
async function present(ctx: Pick<QueryCtx, "db">, loan: Doc<"loans">) {
  const [tool, borrower, lender] = await Promise.all([
    ctx.db.get(loan.toolId),
    ctx.db.get(loan.borrowerId),
    ctx.db.get(loan.lenderId),
  ]);
  return {
    _id: loan._id,
    _creationTime: loan._creationTime,
    status: loan.status,
    startDate: loan.startDate,
    endDate: loan.endDate,
    decidedAt: loan.decidedAt,
    returnedAt: loan.returnedAt,
    overdue: loan.status === "approved" && loan.endDate < today(),
    toolName: tool?.name ?? "Removed tool",
    toolCategory: tool?.category ?? ("other" as const),
    borrowerName: borrower?.name ?? "Unknown",
    lenderName: lender?.name ?? "Unknown",
    lenderTrusted: lender?.trustedLender ?? false,
    borrowerTrusted: borrower?.trustedLender ?? false,
    activity: await recentActivity(ctx, loan._id),
  };
}

export const request = mutation({
  args: { toolId: v.id("tools"), startDate: v.string(), endDate: v.string() },
  handler: async (ctx, { toolId, startDate, endDate }) => {
    const user = await requireUser(ctx);
    const tool = await ctx.db.get(toolId);
    if (!tool || tool.removedAt) throw new ConvexError("Tool not found.");
    if (tool.ownerId === user._id) throw new ConvexError("You can't borrow your own tool.");
    assertLoanRange(startDate, endDate);

    if (await approvedConflict(ctx, toolId, { startDate, endDate })) {
      throw new ConvexError("Already booked for some of those dates.");
    }
    const mine = await ctx.db
      .query("loans")
      .withIndex("by_tool_status", (q) => q.eq("toolId", toolId).eq("status", "pending"))
      .collect();
    if (mine.some((l) => l.borrowerId === user._id)) {
      throw new ConvexError("You already have a pending request for this tool.");
    }
    await consume(ctx, "borrowRequest", user._id);

    const loanId = await ctx.db.insert("loans", {
      toolId,
      borrowerId: user._id,
      lenderId: tool.ownerId,
      startDate,
      endDate,
      status: "pending",
    });
    await audit(ctx, user, "loan.requested", "loan", loanId, `Requested “${tool.name}” for ${startDate} → ${endDate}`);
    await notify(ctx, loanId, "requested");
    return loanId;
  },
});

/** Lender approves or declines a pending request on their own tool. */
export const decide = mutation({
  args: { loanId: v.id("loans"), decision: v.union(v.literal("approved"), v.literal("declined")) },
  handler: async (ctx, { loanId, decision }) => {
    const user = await requireUser(ctx);
    const loan = await loadLoan(ctx, loanId);
    if (loan.lenderId !== user._id) throw new ConvexError("Only the lender can decide this request.");
    if (loan.status !== "pending") throw new ConvexError(`Request is already ${loan.status}.`);

    if (decision === "approved") {
      if (await approvedConflict(ctx, loan.toolId, loan, loan._id)) {
        throw new ConvexError("Those dates now clash with another approved loan.");
      }
    }
    await ctx.db.patch(loanId, { status: decision, decidedAt: Date.now() });
    await audit(ctx, user, `loan.${decision}`, "loan", loanId, `${decision === "approved" ? "Approved" : "Declined"} a request for ${await toolName(ctx, loan)}`);
    await notify(ctx, loanId, decision);

    if (decision === "approved") {
      // Auto-decline other pending requests that overlap the approved range.
      const pending = await ctx.db
        .query("loans")
        .withIndex("by_tool_status", (q) => q.eq("toolId", loan.toolId).eq("status", "pending"))
        .collect();
      for (const other of pending) {
        if (overlaps(other, loan)) {
          await ctx.db.patch(other._id, { status: "declined", decidedAt: Date.now() });
          await audit(ctx, null, "loan.auto_declined", "loan", other._id, "Declined automatically: dates clash with an approved loan");
          await notify(ctx, other._id, "declined");
        }
      }
    }
  },
});

/** Borrower withdraws a request that hasn't been decided yet. */
export const cancel = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, { loanId }) => {
    const user = await requireUser(ctx);
    const loan = await loadLoan(ctx, loanId);
    if (loan.borrowerId !== user._id) throw new ConvexError("Only the borrower can cancel.");
    if (loan.status !== "pending") throw new ConvexError(`Request is already ${loan.status}.`);
    await ctx.db.patch(loanId, { status: "cancelled", decidedAt: Date.now() });
    await audit(ctx, user, "loan.cancelled", "loan", loanId, `Withdrew a request for ${await toolName(ctx, loan)}`);
    await notify(ctx, loanId, "cancelled");
  },
});

/** The lender confirms the tool came back (they're the one who knows). */
export const markReturned = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, { loanId }) => {
    const user = await requireUser(ctx);
    const loan = await loadLoan(ctx, loanId);
    if (loan.lenderId !== user._id) throw new ConvexError("Only the lender can mark a loan returned.");
    if (loan.status !== "approved") throw new ConvexError("Only approved loans can be returned.");
    await ctx.db.patch(loanId, { status: "returned", returnedAt: Date.now() });
    await audit(ctx, user, "loan.returned", "loan", loanId, `Marked ${await toolName(ctx, loan)} returned`);
    await notify(ctx, loanId, "returned");
  },
});

export const myRequests = query({
  args: {},
  handler: async (ctx) => {
    const user = await getViewer(ctx);
    if (!user) return null;
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", user._id))
      .order("desc")
      .take(100);
    return await Promise.all(loans.map((l) => present(ctx, l)));
  },
});

export const incoming = query({
  args: {},
  handler: async (ctx) => {
    const user = await getViewer(ctx);
    if (!user) return null;
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_lender", (q) => q.eq("lenderId", user._id))
      .order("desc")
      .take(100);
    return await Promise.all(loans.map((l) => present(ctx, l)));
  },
});

/** Admin: every loan in the system. */
export const all = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const loans = await ctx.db.query("loans").order("desc").take(200);
    return await Promise.all(loans.map((l) => present(ctx, l)));
  },
});
