import { ConvexError } from "convex/values";

export function categoryLabel(c: string): string {
  return c.replace(/-/g, " ").replace(/^\w/, (s) => s.toUpperCase());
}

export function errorMessage(err: unknown): string {
  if (err instanceof ConvexError) return typeof err.data === "string" ? err.data : "Request failed.";
  return "Something went wrong. Please try again.";
}

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["day", 86_400_000],
  ["hour", 3_600_000],
  ["minute", 60_000],
];
const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

export function timeAgo(ms: number, now = Date.now()): string {
  const diff = ms - now;
  for (const [unit, size] of UNITS) {
    if (Math.abs(diff) >= size || unit === "minute") return rtf.format(Math.round(diff / size), unit);
  }
  return "";
}

export function activityLabel(kind: string, status: "sent" | "failed"): string {
  const what =
    kind === "overdue_reminder" ? "Reminder" : kind === "request_notification" ? "Notification" : "Automation";
  return status === "sent" ? `${what} sent` : `${what} failed`;
}

export function isoToday(): string {
  return new Date().toISOString().slice(0, 10);
}
