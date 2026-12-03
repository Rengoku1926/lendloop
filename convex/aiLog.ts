import { v } from "convex/values";
import { internalMutation } from "./_generated/server";
import { audit } from "./lib/audit";
import { consume } from "./lib/rateLimit";

const statusValidator = v.union(
  v.literal("ok"),
  v.literal("blocked_input"),
  v.literal("blocked_output"),
  v.literal("refused"),
  v.literal("rate_limited"),
  v.literal("disabled"),
  v.literal("error"),
);

/**
 * Called by the AI action before any model call: resolves the signed-in user and
 * consumes one unit of their AI rate limit in the same transaction.
 */
export const begin = internalMutation({
  args: { tokenIdentifier: v.string() },
  handler: async (ctx, { tokenIdentifier }) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", tokenIdentifier))
      .unique();
    if (!user) return { userId: null, allowed: false };
    const allowed = await consume(ctx, "aiDraft", user._id, true);
    return { userId: user._id, allowed };
  },
});

/** One row per AI call: outcome, sizes, tokens and latency. Never the prompt or the reply. */
export const finish = internalMutation({
  args: {
    userId: v.id("users"),
    status: statusValidator,
    reason: v.optional(v.string()),
    model: v.optional(v.string()),
    inputChars: v.number(),
    inputTokens: v.optional(v.number()),
    outputTokens: v.optional(v.number()),
    latencyMs: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const id = await ctx.db.insert("aiRequests", { ...args, at: Date.now() });
    if (args.status !== "ok") {
      const user = await ctx.db.get(args.userId);
      await audit(ctx, user, `ai.${args.status}`, "ai", id, `AI listing draft ${args.status.replace("_", " ")}${args.reason ? `: ${args.reason}` : ""}`);
    }
  },
});
