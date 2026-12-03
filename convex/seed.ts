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

/**
 * Removes the demo data: seed users (tokenIdentifier "seed|…"), their tools,
 * every loan involving them, those loans' automation events, and logged
 * n8n workflow errors. Real users and their data are left alone.
 * `npx convex run seed:clear`
 */
export const clear = internalMutation({
  args: {},
  handler: async (ctx) => {
    const seedUsers = (await ctx.db.query("users").collect()).filter((u) =>
      u.tokenIdentifier.startsWith("seed|"),
    );
    const seedIds = new Set<string>(seedUsers.map((u) => u._id));
    const counts = { users: 0, tools: 0, loans: 0, automationEvents: 0 };

    for (const loan of await ctx.db.query("loans").collect()) {
      if (!seedIds.has(loan.borrowerId) && !seedIds.has(loan.lenderId)) continue;
      const events = await ctx.db
        .query("automationEvents")
        .withIndex("by_loan", (q) => q.eq("loanId", loan._id))
        .collect();
      for (const e of events) {
        await ctx.db.delete(e._id);
        counts.automationEvents++;
      }
      await ctx.db.delete(loan._id);
      counts.loans++;
    }
    for (const e of await ctx.db.query("automationEvents").collect()) {
      if (e.kind === "workflow_error") {
        await ctx.db.delete(e._id);
        counts.automationEvents++;
      }
    }
    for (const user of seedUsers) {
      const tools = await ctx.db
        .query("tools")
        .withIndex("by_owner", (q) => q.eq("ownerId", user._id))
        .collect();
      for (const t of tools) {
        await ctx.db.delete(t._id);
        counts.tools++;
      }
      await ctx.db.delete(user._id);
      counts.users++;
    }
    return counts;
  },
});
