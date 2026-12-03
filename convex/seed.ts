import { internalMutation } from "./_generated/server";

/**
 * Demo data for local review: `npx convex run seed:demo`.
 * Internal only — cannot be called from the browser.
 * Creates two neighbors, a few tools, and one overdue loan so the
 * overdue-reminder workflow has something to do.
 */
export const demo = internalMutation({
  args: {},
  handler: async (ctx) => {
    const existing = await ctx.db.query("users").first();
    if (existing) return "already seeded";

    const ada = await ctx.db.insert("users", {
      tokenIdentifier: "seed|ada",
      name: "Ada Lender",
      email: "ada@example.com",
      role: "user",
      trustedLender: true,
    });
    const bo = await ctx.db.insert("users", {
      tokenIdentifier: "seed|bo",
      name: "Bo Borrower",
      email: "bo@example.com",
      role: "user",
      trustedLender: false,
    });

    const drill = await ctx.db.insert("tools", {
      ownerId: ada,
      name: "Cordless drill",
      category: "power-tools",
      condition: "good",
      description: "18V, two batteries.",
    });
    await ctx.db.insert("tools", {
      ownerId: ada,
      name: "Extension ladder",
      category: "ladders",
      condition: "fair",
      description: "6 m aluminium.",
    });
    await ctx.db.insert("tools", {
      ownerId: bo,
      name: "Hedge trimmer",
      category: "garden",
      condition: "new",
      description: "",
    });

    const day = 86_400_000;
    const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
    await ctx.db.insert("loans", {
      toolId: drill,
      borrowerId: bo,
      lenderId: ada,
      startDate: iso(Date.now() - 6 * day),
      endDate: iso(Date.now() - 2 * day),
      status: "approved",
      decidedAt: Date.now() - 7 * day,
    });
    return "seeded";
  },
});

/**
 * Adds a fresh overdue loan so the overdue-reminder workflow has work:
 * `npx convex run seed:overdueLoan`
 */
export const overdueLoan = internalMutation({
  args: {},
  handler: async (ctx) => {
    const tool = await ctx.db.query("tools").first();
    const borrower = (await ctx.db.query("users").collect()).find((u) => u._id !== tool?.ownerId);
    if (!tool || !borrower) return "run seed:demo first";
    const day = 86_400_000;
    const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
    return await ctx.db.insert("loans", {
      toolId: tool._id,
      borrowerId: borrower._id,
      lenderId: tool.ownerId,
      startDate: iso(Date.now() - 10 * day),
      endDate: iso(Date.now() - 3 * day),
      status: "approved",
      decidedAt: Date.now() - 11 * day,
    });
  },
});
