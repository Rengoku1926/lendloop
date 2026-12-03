import type { Id } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";

/** Most recent automation events for a loan, newest first (for "Reminder sent 2 days ago"). */
export async function recentActivity(ctx: Pick<QueryCtx, "db">, loanId: Id<"loans">, limit = 3) {
  const events = await ctx.db
    .query("automationEvents")
    .withIndex("by_loan", (q) => q.eq("loanId", loanId))
    .order("desc")
    .take(limit);
  return events.map((e) => ({ kind: e.kind, status: e.status, at: e.at }));
}
