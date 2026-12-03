import { ConvexError } from "convex/values";
import { mutation, query } from "./_generated/server";
import { audit } from "./lib/audit";
import { firstName, getViewer, requireUser } from "./lib/auth";

function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Upsert the signed-in user. Called once per session by the client.
 * Role comes from ADMIN_EMAILS on the server — the client can't choose it.
 */
export const store = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new ConvexError("You need to sign in.");

    const name =
      identity.name ?? identity.givenName ?? identity.email?.split("@")[0] ?? "Neighbor";
    const email = identity.email?.toLowerCase();
    const isAdmin = !!email && identity.emailVerified !== false && adminEmails().includes(email);
    const role = isAdmin ? ("admin" as const) : ("user" as const);

    const existing = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique();

    if (existing) {
      if (existing.name !== name || existing.email !== email || existing.role !== role) {
        await ctx.db.patch(existing._id, { name, email, role });
      }
      return existing._id;
    }
    return await ctx.db.insert("users", {
      tokenIdentifier: identity.tokenIdentifier,
      name,
      email,
      role,
      trustedLender: false,
    });
  },
});

export const me = query({
  args: {},
  handler: async (ctx) => {
    const user = await getViewer(ctx);
    if (!user) return null;
    return { _id: user._id, name: user.name, role: user.role, trustedLender: user.trustedLender };
  },
});

/**
 * Data-subject access: everything LendLoop stores about the caller, as one JSON document.
 * Counterparties appear by first name only; their emails and ids are never included.
 * A mutation (not a query) so the export itself is written to the audit log.
 */
export const exportMyData = mutation({
  args: {},
  handler: async (ctx) => {
    const me = await requireUser(ctx);
    const [tools, borrowed, lent, ai, trail] = await Promise.all([
      ctx.db.query("tools").withIndex("by_owner", (q) => q.eq("ownerId", me._id)).collect(),
      ctx.db.query("loans").withIndex("by_borrower", (q) => q.eq("borrowerId", me._id)).collect(),
      ctx.db.query("loans").withIndex("by_lender", (q) => q.eq("lenderId", me._id)).collect(),
      ctx.db.query("aiRequests").withIndex("by_user", (q) => q.eq("userId", me._id)).collect(),
      ctx.db.query("auditLog").withIndex("by_actor", (q) => q.eq("actorId", me._id)).collect(),
    ]);

    const loanView = async (l: (typeof borrowed)[number], role: "borrower" | "lender") => {
      const [tool, other] = await Promise.all([ctx.db.get(l.toolId), ctx.db.get(role === "borrower" ? l.lenderId : l.borrowerId)]);
      const events = await ctx.db.query("automationEvents").withIndex("by_loan", (q) => q.eq("loanId", l._id)).collect();
      return {
        id: l._id,
        role,
        tool: tool?.name ?? "Removed tool",
        [role === "borrower" ? "lender" : "borrower"]: other ? firstName(other.name) : "Unknown",
        status: l.status,
        startDate: l.startDate,
        endDate: l.endDate,
        requestedAt: new Date(l._creationTime).toISOString(),
        notifications: events.map((e) => ({ kind: e.kind, status: e.status, at: new Date(e.at).toISOString() })),
      };
    };

    await audit(ctx, me, "user.data_exported", "user", me._id, "Downloaded a copy of their data");

    return {
      exportedAt: new Date().toISOString(),
      profile: { name: me.name, email: me.email ?? null, role: me.role, trustedLender: me.trustedLender, joinedAt: new Date(me._creationTime).toISOString() },
      listings: tools.map((t) => ({
        id: t._id, name: t.name, category: t.category, condition: t.condition, description: t.description,
        listedAt: new Date(t._creationTime).toISOString(), removedAt: t.removedAt ? new Date(t.removedAt).toISOString() : null,
      })),
      loans: [...(await Promise.all(borrowed.map((l) => loanView(l, "borrower")))), ...(await Promise.all(lent.map((l) => loanView(l, "lender"))))],
      aiAssistantUsage: ai.map((r) => ({ at: new Date(r.at).toISOString(), status: r.status })),
      activity: trail.map((r) => ({ at: new Date(r.at).toISOString(), action: r.action, summary: r.summary })),
    };
  },
});

/** The caller's own recent activity, for the Privacy page. */
export const myActivity = query({
  args: {},
  handler: async (ctx) => {
    const me = await getViewer(ctx);
    if (!me) return null;
    const rows = await ctx.db.query("auditLog").withIndex("by_actor", (q) => q.eq("actorId", me._id)).order("desc").take(20);
    return rows.map((r) => ({ _id: r._id, at: r.at, action: r.action, summary: r.summary }));
  },
});
