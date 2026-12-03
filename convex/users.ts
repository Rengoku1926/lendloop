import { ConvexError } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getViewer } from "./lib/auth";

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
