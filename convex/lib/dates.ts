import { ConvexError } from "convex/values";
import { MAX_LOAN_DAYS } from "./validators";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

export function today(now = Date.now()): string {
  return new Date(now).toISOString().slice(0, 10);
}

export function isIsoDate(s: string): boolean {
  return DATE_RE.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

export function assertLoanRange(startDate: string, endDate: string, now = Date.now()) {
  if (!isIsoDate(startDate) || !isIsoDate(endDate)) {
    throw new ConvexError("Dates must be YYYY-MM-DD.");
  }
  if (startDate < today(now)) throw new ConvexError("Start date is in the past.");
  if (endDate < startDate) throw new ConvexError("End date is before start date.");
  if (daysBetween(startDate, endDate) + 1 > MAX_LOAN_DAYS) {
    throw new ConvexError(`Loans can be at most ${MAX_LOAN_DAYS} days.`);
  }
}

/** Inclusive ranges overlap unless one ends before the other starts. */
export function overlaps(a: { startDate: string; endDate: string }, b: { startDate: string; endDate: string }) {
  return !(a.endDate < b.startDate || a.startDate > b.endDate);
}
