import { query } from "./_generated/server";
import { firstName, getViewer } from "./lib/auth";
import { today } from "./lib/dates";

/** Counts for the signed-in header tiles and nav badges. Viewer-scoped only. */
export const summary = query({
  args: {},
  handler: async (ctx) => {
    const viewer = await getViewer(ctx);
    if (!viewer) return null;
    const asOf = today();

    const [incoming, borrowing, mine] = await Promise.all([
      ctx.db.query("loans").withIndex("by_lender", (q) => q.eq("lenderId", viewer._id)).collect(),
      ctx.db.query("loans").withIndex("by_borrower", (q) => q.eq("borrowerId", viewer._id)).collect(),
      ctx.db.query("tools").withIndex("by_owner", (q) => q.eq("ownerId", viewer._id)).collect(),
    ]);

    return {
      firstName: firstName(viewer.name),
      role: viewer.role,
      trusted: viewer.trustedLender,
      myListings: mine.filter((t) => !t.removedAt).length,
      lentOut: incoming.filter((l) => l.status === "approved").length,
      waitingOnMe: incoming.filter((l) => l.status === "pending").length,
      borrowing: borrowing.filter((l) => l.status === "approved").length,
      myPending: borrowing.filter((l) => l.status === "pending").length,
      overdue: borrowing.filter((l) => l.status === "approved" && l.endDate < asOf).length,
    };
  },
});
