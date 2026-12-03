import { v } from "convex/values";

// Shared by Convex functions and the Next.js UI (convex/values is client-safe).
export const CATEGORIES = [
  "power-tools",
  "hand-tools",
  "garden",
  "ladders",
  "cleaning",
  "camping",
  "kitchen",
  "other",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const CONDITIONS = ["new", "good", "fair", "worn"] as const;
export type Condition = (typeof CONDITIONS)[number];

export const LOAN_STATUSES = ["pending", "approved", "declined", "cancelled", "returned"] as const;
export type LoanStatus = (typeof LOAN_STATUSES)[number];

export const categoryValidator = v.union(...CATEGORIES.map((c) => v.literal(c)));
export const conditionValidator = v.union(...CONDITIONS.map((c) => v.literal(c)));
export const loanStatusValidator = v.union(...LOAN_STATUSES.map((s) => v.literal(s)));

export const automationKindValidator = v.union(
  v.literal("request_notification"),
  v.literal("overdue_reminder"),
  v.literal("workflow_error"),
);
export const automationStatusValidator = v.union(v.literal("sent"), v.literal("failed"));

export const MAX_LOAN_DAYS = 30;
