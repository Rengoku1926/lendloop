import type { Doc, Id } from "./_generated/dataModel";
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

const NEIGHBOURS = [
  { key: "maya", name: "Maya Okafor", trusted: true },
  { key: "liam", name: "Liam Chen", trusted: false },
  { key: "sofia", name: "Sofia Rossi", trusted: true },
  { key: "arjun", name: "Arjun Mehta", trusted: false },
  { key: "hana", name: "Hana Sato", trusted: false },
  { key: "noah", name: "Noah Williams", trusted: true },
  { key: "zara", name: "Zara Ahmed", trusted: false },
  { key: "elena", name: "Elena Petrova", trusted: false },
  { key: "tomas", name: "Tomás García", trusted: true },
  { key: "priya", name: "Priya Nair", trusted: false },
  { key: "jonas", name: "Jonas Becker", trusted: false },
  { key: "amara", name: "Amara Diallo", trusted: true },
] as const;
type Key = (typeof NEIGHBOURS)[number]["key"];

const TOOLS: { owner: Key; name: string; category: Doc<"tools">["category"]; condition: Doc<"tools">["condition"]; description: string }[] = [
  { owner: "maya", name: "Cordless drill", category: "power-tools", condition: "good", description: "18V with two batteries and a set of wood and masonry bits." },
  { owner: "maya", name: "Pressure washer", category: "cleaning", condition: "good", description: "Great for patios and bikes. Comes with the rotary nozzle." },
  { owner: "maya", name: "Stand mixer", category: "kitchen", condition: "new", description: "Dough hook, whisk and paddle. Please wash before returning." },
  { owner: "liam", name: "Circular saw", category: "power-tools", condition: "fair", description: "Blade is a little dull but cuts fine for rough work." },
  { owner: "liam", name: "4-person tent", category: "camping", condition: "good", description: "Pops up in ten minutes. Footprint included." },
  { owner: "sofia", name: "Hedge trimmer", category: "garden", condition: "new", description: "Electric, 60 cm blade. Extension lead not included." },
  { owner: "sofia", name: "Lawn mower", category: "garden", condition: "good", description: "Petrol, self-propelled. Fuel can is in the shed." },
  { owner: "sofia", name: "Pasta machine", category: "kitchen", condition: "good", description: "Hand-cranked, with a spaghetti and fettuccine cutter." },
  { owner: "arjun", name: "Step ladder", category: "ladders", condition: "good", description: "Five steps, folds flat. Fits in a hatchback." },
  { owner: "arjun", name: "Socket set", category: "hand-tools", condition: "worn", description: "Metric and imperial. One 10 mm socket is missing (of course)." },
  { owner: "hana", name: "Carpet cleaner", category: "cleaning", condition: "good", description: "Bring your own shampoo. Tank empties easily." },
  { owner: "hana", name: "Camping stove", category: "camping", condition: "good", description: "Two burners. Gas canister not included." },
  { owner: "noah", name: "Extension ladder", category: "ladders", condition: "fair", description: "6 m aluminium. Needs two people to carry." },
  { owner: "noah", name: "Tile cutter", category: "hand-tools", condition: "good", description: "Manual cutter for tiles up to 60 cm." },
  { owner: "noah", name: "Jigsaw", category: "power-tools", condition: "good", description: "Variable speed with spare blades." },
  { owner: "zara", name: "Leaf blower", category: "garden", condition: "fair", description: "Cordless. Battery lasts about 25 minutes." },
  { owner: "zara", name: "Sleeping bags (x2)", category: "camping", condition: "good", description: "Rated to 2°C. Freshly washed." },
  { owner: "elena", name: "Ice cream maker", category: "kitchen", condition: "new", description: "Freeze the bowl overnight before using it." },
  { owner: "elena", name: "Stud finder", category: "hand-tools", condition: "good", description: "Finds wood, metal and live wires." },
  { owner: "tomas", name: "Wheelbarrow", category: "garden", condition: "worn", description: "Squeaky but sturdy. Tyre was pumped last week." },
  { owner: "tomas", name: "Orbital sander", category: "power-tools", condition: "good", description: "Comes with a pack of 120 and 240 grit pads." },
  { owner: "tomas", name: "Projector", category: "other", condition: "good", description: "1080p, HDMI. Perfect for garden movie nights." },
  { owner: "priya", name: "Wet & dry vacuum", category: "cleaning", condition: "good", description: "Handles water and sawdust. Filter cleaned." },
  { owner: "priya", name: "Folding tables (x2)", category: "other", condition: "fair", description: "1.8 m each. Good for parties and garage sales." },
  { owner: "jonas", name: "Kayak", category: "camping", condition: "good", description: "Single-seater with paddle and life jacket." },
  { owner: "jonas", name: "Bread maker", category: "kitchen", condition: "worn", description: "Still makes a great loaf. Manual included." },
  { owner: "amara", name: "Tree pruner", category: "garden", condition: "good", description: "Telescopic, reaches about 4 m." },
  { owner: "amara", name: "Laser level", category: "hand-tools", condition: "new", description: "Self-levelling cross-line laser with tripod." },
];

/**
 * A busier neighbourhood for UI review: `npx convex run seed:rich`.
 * 12 seed neighbours, 28 tools, loans in every state between them, and loans
 * that involve the first admin (or first real user) in both directions so the
 * dashboard has requests to answer, loans due back and automation activity.
 * Rows go straight into the tables, so no n8n webhooks fire.
 * Everything it adds is removed by `seed:clear`.
 */
export const rich = internalMutation({
  args: {},
  handler: async (ctx) => {
    if (await ctx.db.query("users").withIndex("by_token", (q) => q.eq("tokenIdentifier", "seed|rich-maya")).first()) {
      return "already seeded: run seed:clear first";
    }
    const users = await ctx.db.query("users").collect();
    const real = users.filter((u) => !u.tokenIdentifier.startsWith("seed|"));
    const me = real.find((u) => u.role === "admin") ?? real[0];

    const day = 86_400_000;
    const now = Date.now();
    const iso = (offsetDays: number) => new Date(now + offsetDays * day).toISOString().slice(0, 10);

    const ids = {} as Record<Key, Id<"users">>;
    for (const n of NEIGHBOURS) {
      ids[n.key] = await ctx.db.insert("users", {
        tokenIdentifier: `seed|rich-${n.key}`,
        name: n.name,
        email: `${n.key}@example.com`,
        role: "user",
        trustedLender: n.trusted,
      });
    }
    const tools = new Map<string, Doc<"tools">>();
    for (const t of TOOLS) {
      const id = await ctx.db.insert("tools", { ownerId: ids[t.owner], name: t.name, category: t.category, condition: t.condition, description: t.description });
      tools.set(t.name, (await ctx.db.get(id))!);
    }

    let events = 0;
    // Audit rows are part of the demo too; seed:clear removes them with the seed users.
    async function loan(
      toolName: string,
      borrowerId: Id<"users">,
      start: number,
      end: number,
      status: Doc<"loans">["status"],
      opts: { createdDaysAgo?: number; reminder?: boolean; failed?: boolean } = {},
      tool: Doc<"tools"> | undefined = tools.get(toolName),
    ) {
      if (!tool) return;
      const created = now - (opts.createdDaysAgo ?? Math.max(1, -start + 2)) * day;
      const loanId = await ctx.db.insert("loans", {
        toolId: tool._id,
        borrowerId,
        lenderId: tool.ownerId,
        startDate: iso(start),
        endDate: iso(end),
        status,
        ...(status !== "pending" && status !== "cancelled" ? { decidedAt: created + day / 3 } : {}),
        ...(status === "returned" ? { returnedAt: now + end * day } : {}),
      });
      const log = async (kind: Doc<"automationEvents">["kind"], what: string, at: number, failed = false) => {
        await ctx.db.insert("automationEvents", {
          loanId, kind, status: failed ? "failed" : "sent", idempotencyKey: kind === "overdue_reminder" ? `overdue_reminder:${loanId}:${what}` : `request_notification:${loanId}:${what}`,
          attempts: failed ? 5 : 1, at, ...(failed ? { detail: "Webhook returned 502 after 5 attempts" } : {}),
        });
        events++;
      };
      const borrower = await ctx.db.get(borrowerId);
      const lender = await ctx.db.get(tool.ownerId);
      await ctx.db.insert("auditLog", { actorId: borrowerId, actor: borrower?.role === "admin" ? "admin" : "user", action: "loan.requested", targetType: "loan", targetId: loanId, summary: `Requested “${tool.name}” for ${iso(start)} → ${iso(end)}`, at: created });
      if (status === "approved" || status === "declined" || status === "returned") {
        await ctx.db.insert("auditLog", { actorId: tool.ownerId, actor: lender?.role === "admin" ? "admin" : "user", action: `loan.${status === "declined" ? "declined" : "approved"}`, targetType: "loan", targetId: loanId, summary: `${status === "declined" ? "Declined" : "Approved"} a request for “${tool.name}”`, at: created + day / 3 });
      }
      if (status === "returned") {
        await ctx.db.insert("auditLog", { actorId: tool.ownerId, actor: lender?.role === "admin" ? "admin" : "user", action: "loan.returned", targetType: "loan", targetId: loanId, summary: `Marked “${tool.name}” returned`, at: now + end * day });
      }
      if (status === "cancelled") {
        await ctx.db.insert("auditLog", { actorId: borrowerId, actor: "user", action: "loan.cancelled", targetType: "loan", targetId: loanId, summary: `Withdrew a request for “${tool.name}”`, at: created + day / 2 });
      }
      await log("request_notification", "requested", created + 60_000, opts.failed);
      if (status !== "pending" && status !== "cancelled") await log("request_notification", status, created + day / 3 + 60_000);
      if (opts.reminder) await log("overdue_reminder", iso(0), now - 3 * 3_600_000);
      return loanId;
    }

    // Between neighbours: every state, so the admin view has history.
    await loan("Cordless drill", ids.liam, -2, 3, "approved");
    await loan("Lawn mower", ids.arjun, -1, 1, "approved");
    await loan("Extension ladder", ids.elena, -9, -3, "approved", { reminder: true });
    await loan("Kayak", ids.priya, -6, -1, "approved", { reminder: true });
    await loan("Projector", ids.hana, -20, -18, "returned");
    await loan("Pressure washer", ids.noah, -15, -13, "returned");
    await loan("Folding tables (x2)", ids.zara, -30, -28, "returned");
    await loan("Jigsaw", ids.amara, 2, 4, "pending");
    await loan("Pasta machine", ids.jonas, 5, 6, "pending");
    await loan("Tile cutter", ids.maya, 1, 3, "declined");
    await loan("Camping stove", ids.tomas, -4, -2, "cancelled");
    await loan("Wet & dry vacuum", ids.sofia, 3, 5, "pending", { failed: true });
    await loan("Orbital sander", ids.liam, -12, -10, "returned");

    if (!me) return { users: NEIGHBOURS.length, tools: TOOLS.length, events, note: "no real user yet: sign in, then seed:clear and seed:rich" };

    // You as borrower.
    await loan("Hedge trimmer", me._id, -3, 2, "approved");
    await loan("4-person tent", me._id, -7, -2, "approved", { reminder: true });
    await loan("Laser level", me._id, 4, 6, "pending");
    await loan("Stand mixer", me._id, 7, 8, "pending");
    await loan("Leaf blower", me._id, -10, -8, "returned");
    await loan("Socket set", me._id, -5, -4, "declined");
    await loan("Sleeping bags (x2)", me._id, -25, -22, "returned");

    // You as lender, on your own listings.
    const mine = (await ctx.db.query("tools").withIndex("by_owner", (q) => q.eq("ownerId", me._id)).collect()).filter((t) => !t.removedAt);
    const borrowers = [ids.maya, ids.noah, ids.zara, ids.tomas, ids.hana, ids.priya];
    let b = 0;
    for (const t of mine) {
      await loan(t.name, borrowers[b++ % borrowers.length], -1, 3, "approved", {}, t);
      await loan(t.name, borrowers[b++ % borrowers.length], 6, 8, "pending", {}, t);
      await loan(t.name, borrowers[b++ % borrowers.length], 10, 12, "pending", {}, t);
      await loan(t.name, borrowers[b++ % borrowers.length], -14, -12, "returned", {}, t);
    }
    return { users: NEIGHBOURS.length, tools: TOOLS.length, yourListingsUsed: mine.length, events };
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
      for (const r of (await ctx.db.query("auditLog").collect()).filter((r) => r.targetId === loan._id)) await ctx.db.delete(r._id);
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
      for (const r of await ctx.db.query("auditLog").withIndex("by_actor", (q) => q.eq("actorId", user._id)).collect()) await ctx.db.delete(r._id);
      for (const r of await ctx.db.query("aiRequests").withIndex("by_user", (q) => q.eq("userId", user._id)).collect()) await ctx.db.delete(r._id);
      for (const bucket of ["borrowRequest", "newListing", "aiDraft"]) {
        const r = await ctx.db.query("rateLimits").withIndex("by_key", (q) => q.eq("key", `${bucket}:${user._id}`)).unique();
        if (r) await ctx.db.delete(r._id);
      }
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
