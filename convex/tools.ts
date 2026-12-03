import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { internal } from "./_generated/api";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { audit } from "./lib/audit";
import { getViewer, requireUser } from "./lib/auth";
import { consume } from "./lib/rateLimit";
import { today } from "./lib/dates";
import { categoryValidator, conditionValidator } from "./lib/validators";

const NAME_MAX = 80;
const DESCRIPTION_MAX = 500;

function clean(fields: { name: string; description: string }) {
  const name = fields.name.trim();
  const description = fields.description.trim();
  if (!name) throw new ConvexError("Name is required.");
  if (name.length > NAME_MAX) throw new ConvexError(`Name is limited to ${NAME_MAX} characters.`);
  if (description.length > DESCRIPTION_MAX) {
    throw new ConvexError(`Description is limited to ${DESCRIPTION_MAX} characters.`);
  }
  return { name, description };
}

/** A tool is "on loan" if it has an approved, un-returned loan that has started. */
async function isOnLoan(ctx: Pick<QueryCtx, "db">, toolId: Id<"tools">, asOf: string) {
  const approved = await ctx.db
    .query("loans")
    .withIndex("by_tool_status", (q) => q.eq("toolId", toolId).eq("status", "approved"))
    .collect();
  return approved.some((l) => l.startDate <= asOf);
}

/**
 * PUBLIC (no auth). Data minimisation: name + category only, and only tools
 * that are available right now. No owner, condition or description.
 */
export const listPublic = query({
  args: {},
  handler: async (ctx) => {
    const asOf = today();
    const tools = await ctx.db.query("tools").order("desc").take(200);
    const result: { _id: Id<"tools">; name: string; category: Doc<"tools">["category"] }[] = [];
    for (const t of tools) {
      if (t.removedAt || (await isOnLoan(ctx, t._id, asOf))) continue;
      result.push({ _id: t._id, name: t.name, category: t.category });
    }
    return result;
  },
});

/** Signed-in board: every live tool with availability, filterable by category. */
export const list = query({
  args: { category: v.optional(categoryValidator) },
  handler: async (ctx, { category }) => {
    const viewer = await getViewer(ctx);
    if (!viewer) return null; // client shows a loading state until users.store has run
    const asOf = today();

    const tools = category
      ? await ctx.db.query("tools").withIndex("by_category", (q) => q.eq("category", category)).collect()
      : await ctx.db.query("tools").order("desc").take(500);

    const live = tools.filter((t) => !t.removedAt);
    return await Promise.all(
      live.map(async (t) => {
        const owner = await ctx.db.get(t.ownerId);
        return {
          _id: t._id,
          name: t.name,
          category: t.category,
          condition: t.condition,
          description: t.description,
          // Owner's display name only — no email is ever sent to other users.
          ownerName: owner?.name ?? "Unknown",
          ownerTrusted: owner?.trustedLender ?? false,
          isMine: t.ownerId === viewer._id,
          onLoan: await isOnLoan(ctx, t._id, asOf),
        };
      }),
    );
  },
});

export const mine = query({
  args: {},
  handler: async (ctx) => {
    const viewer = await getViewer(ctx);
    if (!viewer) return null;
    const asOf = today();
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_owner", (q) => q.eq("ownerId", viewer._id))
      .collect();
    return await Promise.all(
      tools
        .filter((t) => !t.removedAt)
        .map(async (t) => {
          const pending = await ctx.db
            .query("loans")
            .withIndex("by_tool_status", (q) => q.eq("toolId", t._id).eq("status", "pending"))
            .collect();
          return {
            ...t,
            onLoan: await isOnLoan(ctx, t._id, asOf),
            pendingRequests: pending.length,
          };
        }),
    );
  },
});

export const create = mutation({
  args: {
    name: v.string(),
    category: categoryValidator,
    condition: conditionValidator,
    description: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const { name, description } = clean(args);
    await consume(ctx, "newListing", user._id);
    const toolId = await ctx.db.insert("tools", {
      ownerId: user._id,
      name,
      description,
      category: args.category,
      condition: args.condition,
    });
    await audit(ctx, user, "tool.created", "tool", toolId, `Listed “${name}”`);
    return toolId;
  },
});

export const update = mutation({
  args: {
    toolId: v.id("tools"),
    name: v.string(),
    category: categoryValidator,
    condition: conditionValidator,
    description: v.string(),
  },
  handler: async (ctx, { toolId, ...fields }) => {
    const user = await requireUser(ctx);
    const tool = await ctx.db.get(toolId);
    if (!tool || tool.removedAt) throw new ConvexError("Tool not found.");
    // Only the owner may edit. Admins can remove, not rewrite, other people's listings.
    if (tool.ownerId !== user._id) throw new ConvexError("You can only edit your own listings.");
    const { name, description } = clean(fields);
    await ctx.db.patch(toolId, {
      name,
      description,
      category: fields.category,
      condition: fields.condition,
    });
    await audit(ctx, user, "tool.updated", "tool", toolId, `Edited “${name}”`);
  },
});

/** Owner or admin. Soft-deletes and declines any pending requests (with notifications). */
export const remove = mutation({
  args: { toolId: v.id("tools") },
  handler: async (ctx, { toolId }) => {
    const user = await requireUser(ctx);
    const tool = await ctx.db.get(toolId);
    if (!tool || tool.removedAt) throw new ConvexError("Tool not found.");

    const isOwner = tool.ownerId === user._id;
    if (!isOwner && user.role !== "admin") {
      throw new ConvexError("You can only remove your own listings.");
    }

    const approved = await ctx.db
      .query("loans")
      .withIndex("by_tool_status", (q) => q.eq("toolId", toolId).eq("status", "approved"))
      .first();
    if (approved && isOwner && user.role !== "admin") {
      throw new ConvexError("This tool has an active or upcoming loan. Mark it returned first.");
    }

    await ctx.db.patch(toolId, { removedAt: Date.now(), removedBy: user._id });
    await audit(
      ctx,
      user,
      isOwner ? "tool.removed" : "tool.moderated",
      "tool",
      toolId,
      isOwner ? `Removed “${tool.name}”` : `Admin removed “${tool.name}” from the board`,
    );

    const pending = await ctx.db
      .query("loans")
      .withIndex("by_tool_status", (q) => q.eq("toolId", toolId).eq("status", "pending"))
      .collect();
    for (const loan of pending) {
      await ctx.db.patch(loan._id, { status: "declined", decidedAt: Date.now() });
      await ctx.scheduler.runAfter(0, internal.notify.sendLoanEvent, {
        loanId: loan._id,
        event: "declined",
        attempt: 1,
      });
    }
  },
});
