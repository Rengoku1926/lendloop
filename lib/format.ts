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

const DAY_MS = 86_400_000;

export function addDays(iso: string, n: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
}

/** Inclusive day count for a YYYY-MM-DD range. */
export function dayCount(start: string, end: string): number {
  return Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / DAY_MS) + 1;
}

const dayFmt = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
export function prettyDate(iso: string): string {
  return dayFmt.format(new Date(`${iso}T00:00:00Z`));
}
export function prettyRange(start: string, end: string): string {
  return start === end ? prettyDate(start) : `${prettyDate(start)} → ${prettyDate(end)}`;
}

/** Days until (positive) or since (negative) a date, relative to UTC today. */
export function daysFromToday(iso: string): number {
  return dayCount(isoToday(), iso) - 1;
}

export function greeting(now = new Date()): string {
  const h = now.getHours();
  return h < 5 ? "Up late" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

const dFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", timeZone: "UTC" });
const dmFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
/** Compact range for tight rows: "13–15 Dec", "30 Nov – 2 Dec", "4 Dec". */
export function shortRange(start: string, end: string): string {
  const a = new Date(`${start}T00:00:00Z`);
  const b = new Date(`${end}T00:00:00Z`);
  if (start === end) return dmFmt.format(a);
  if (a.getUTCMonth() === b.getUTCMonth()) return `${dFmt.format(a)}–${dmFmt.format(b)}`;
  return `${dmFmt.format(a)} – ${dmFmt.format(b)}`;
}
