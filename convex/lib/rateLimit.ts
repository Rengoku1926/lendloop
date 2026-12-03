import { ConvexError } from "convex/values";
import type { Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";

export const LIMITS = {
  borrowRequest: { max: 10, windowMs: 60 * 60_000, label: "borrow requests per hour" },
  newListing: { max: 20, windowMs: 24 * 60 * 60_000, label: "new listings per day" },
  aiDraft: { max: 10, windowMs: 60 * 60_000, label: "AI drafts per hour" },
} as const;
export type Bucket = keyof typeof LIMITS;

/**
 * Fixed-window counter. Runs inside a mutation, so the check and the increment are
 * one transaction: two concurrent requests can't both slip under the limit.
 * Returns false instead of throwing when `soft` is set (the AI path logs it first).
 */
export async function consume(ctx: Pick<MutationCtx, "db">, bucket: Bucket, userId: Id<"users">, soft = false) {
  const { max, windowMs, label } = LIMITS[bucket];
  const key = `${bucket}:${userId}`;
  const now = Date.now();
  const row = await ctx.db.query("rateLimits").withIndex("by_key", (q) => q.eq("key", key)).unique();

  if (!row || now - row.windowStart >= windowMs) {
    if (row) await ctx.db.patch(row._id, { windowStart: now, count: 1 });
    else await ctx.db.insert("rateLimits", { key, windowStart: now, count: 1 });
    return true;
  }
  if (row.count >= max) {
    if (soft) return false;
    const mins = Math.ceil((row.windowStart + windowMs - now) / 60_000);
    throw new ConvexError(`Slow down: the limit is ${max} ${label}. Try again in ${mins} min.`);
  }
  await ctx.db.patch(row._id, { count: row.count + 1 });
  return true;
}
