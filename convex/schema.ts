import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import {
  automationKindValidator,
  automationStatusValidator,
  categoryValidator,
  conditionValidator,
  loanStatusValidator,
} from "./lib/validators";

export default defineSchema({
  users: defineTable({
    tokenIdentifier: v.string(), // from the Clerk JWT; never trusted from the client
    name: v.string(),
    email: v.optional(v.string()),
    role: v.union(v.literal("admin"), v.literal("user")),
    trustedLender: v.boolean(),
  }).index("by_token", ["tokenIdentifier"]),

  tools: defineTable({
    ownerId: v.id("users"),
    name: v.string(),
    category: categoryValidator,
    condition: conditionValidator,
    description: v.string(),
    // Soft delete keeps loan history intact.
    removedAt: v.optional(v.number()),
    removedBy: v.optional(v.id("users")),
  })
    .index("by_owner", ["ownerId"])
    .index("by_category", ["category"]),

  loans: defineTable({
    toolId: v.id("tools"),
    borrowerId: v.id("users"),
    lenderId: v.id("users"), // denormalised from tool.ownerId for indexed "incoming" lookups
    startDate: v.string(), // YYYY-MM-DD
    endDate: v.string(), // YYYY-MM-DD, inclusive
    status: loanStatusValidator,
    decidedAt: v.optional(v.number()),
    returnedAt: v.optional(v.number()),
  })
    .index("by_borrower", ["borrowerId"])
    .index("by_lender", ["lenderId"])
    .index("by_tool_status", ["toolId", "status"])
    .index("by_status_end", ["status", "endDate"]),

  // One row per idempotency key: retries update the row instead of adding new ones.
  automationEvents: defineTable({
    loanId: v.optional(v.id("loans")),
    kind: automationKindValidator,
    status: automationStatusValidator,
    idempotencyKey: v.string(),
    detail: v.optional(v.string()),
    attempts: v.number(),
    at: v.number(),
  })
    .index("by_key", ["idempotencyKey"])
    .index("by_loan", ["loanId", "at"])
    .index("by_status", ["status", "at"]),

  // Append-only trail of state changes (who did what, when). No free text from users,
  // no emails: targets are referenced by id and a short, server-written summary.
  auditLog: defineTable({
    actorId: v.optional(v.id("users")), // absent for system actors (n8n, scheduler)
    actor: v.union(v.literal("user"), v.literal("admin"), v.literal("system")),
    action: v.string(), // e.g. "loan.approved", "tool.removed"
    targetType: v.union(v.literal("tool"), v.literal("loan"), v.literal("user"), v.literal("automation"), v.literal("ai")),
    targetId: v.optional(v.string()),
    summary: v.string(),
    at: v.number(),
  })
    .index("by_at", ["at"])
    .index("by_actor", ["actorId", "at"])
    .index("by_action", ["action", "at"]),

  // Fixed-window counters for per-user rate limits.
  rateLimits: defineTable({
    key: v.string(), // `${bucket}:${userId}`
    windowStart: v.number(),
    count: v.number(),
  }).index("by_key", ["key"]),

  // Metadata about AI assistant calls. Never the prompt or the model's answer.
  aiRequests: defineTable({
    userId: v.id("users"),
    status: v.union(
      v.literal("ok"),
      v.literal("blocked_input"),
      v.literal("blocked_output"),
      v.literal("refused"),
      v.literal("rate_limited"),
      v.literal("disabled"),
      v.literal("error"),
    ),
    reason: v.optional(v.string()),
    model: v.optional(v.string()),
    inputChars: v.number(),
    inputTokens: v.optional(v.number()),
    outputTokens: v.optional(v.number()),
    latencyMs: v.optional(v.number()),
    at: v.number(),
  })
    .index("by_user", ["userId", "at"])
    .index("by_at", ["at"]),
});
