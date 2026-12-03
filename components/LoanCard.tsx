"use client";

import type { FunctionReturnType } from "convex/server";
import { BellRing, CalendarDays, Check, CircleAlert, Clock, ShieldCheck, X } from "lucide-react";
import { motion } from "motion/react";
import type { ReactNode } from "react";
import type { api } from "@/convex/_generated/api";
import { dayCount, daysFromToday, prettyRange, timeAgo } from "@/lib/format";
import { Avatar } from "./ui/Avatar";
import { itemVariants } from "./ui/States";
import { ToolGlyph } from "./ui/ToolGlyph";

export type LoanView = NonNullable<FunctionReturnType<typeof api.loans.myRequests>>[number];

export function statusBadge(loan: LoanView) {
  if (loan.overdue) return <span className="badge badge-rose pulse"><span className="dot" /> Overdue</span>;
  switch (loan.status) {
    case "pending": return <span className="badge badge-sky pulse"><span className="dot" /> Awaiting reply</span>;
    case "approved": return <span className="badge badge-mint"><span className="dot" /> Active</span>;
    case "returned": return <span className="badge"><Check /> Returned</span>;
    case "declined": return <span className="badge badge-rose"><X /> Declined</span>;
    case "cancelled": return <span className="badge badge-outline">Cancelled</span>;
  }
}

export function dueLabel(loan: LoanView) {
  if (loan.status !== "approved") return null;
  const startIn = daysFromToday(loan.startDate);
  if (startIn > 0) return `Starts in ${startIn} ${startIn === 1 ? "day" : "days"}`;
  const d = daysFromToday(loan.endDate);
  if (d < 0) return `${-d} ${d === -1 ? "day" : "days"} late`;
  if (d === 0) return "Due back today";
  return `Due back in ${d} ${d === 1 ? "day" : "days"}`;
}

function Steps({ status }: { status: LoanView["status"] }) {
  const bad = status === "declined" || status === "cancelled";
  const reached = status === "pending" ? 0 : status === "approved" ? 1 : status === "returned" ? 2 : 0;
  const labels = ["Requested", bad ? (status === "declined" ? "Declined" : "Cancelled") : "Approved", "Returned"];
  return (
    <div className="steps" aria-label={`Status: ${status}`}>
      {labels.slice(0, bad ? 2 : 3).map((label, i) => {
        const state = bad && i === 1 ? "bad" : i < reached || (i === reached && status === "returned") ? "done" : i === reached ? "current" : "";
        return (
          <div key={label} className="row gap-6">
            {i > 0 && <span className={`step-line ${i <= reached || (bad && i === 1) ? "done" : ""}`} />}
            <span className={`step ${state}`}>
              <span className="pip">{state === "done" ? <Check strokeWidth={3} /> : state === "bad" ? <X strokeWidth={3} /> : null}</span>
              {label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function LoanCard({ loan, person, actions }: { loan: LoanView; person: { name: string; label: string; trusted?: boolean }; actions?: ReactNode }) {
  const due = dueLabel(loan);
  const last = loan.activity[0];
  return (
    <motion.article variants={itemVariants} className="loan glass">
      <ToolGlyph category={loan.toolCategory} />
      <div style={{ minWidth: 0 }}>
        <div className="row gap-8 row-wrap">
          <h3 className="title">{loan.toolName}</h3>
          {statusBadge(loan)}
        </div>
        <div className="meta mt-8">
          <span>
            <Avatar name={person.name} size="sm" />
            {person.label} <strong style={{ color: "var(--ink)", fontWeight: 500 }}>{person.name}</strong>
            {person.trusted && <ShieldCheck color="var(--mint)" />}
          </span>
          <span><CalendarDays /> {prettyRange(loan.startDate, loan.endDate)} · {dayCount(loan.startDate, loan.endDate)}d</span>
          {due && <span style={{ color: loan.overdue ? "var(--rose)" : undefined }}><Clock /> {due}</span>}
        </div>
        <Steps status={loan.status} />
        {last && (
          <div className={`activity ${last.status === "sent" ? "ok" : "bad"}`}>
            {last.status === "sent" ? <BellRing /> : <CircleAlert />}
            {last.kind === "overdue_reminder" ? "Reminder" : "Notification"} {last.status === "sent" ? "sent" : "failed"} {timeAgo(last.at)}
          </div>
        )}
      </div>
      {actions && <div className="actions">{actions}</div>}
    </motion.article>
  );
}

export type LoanFilter = "all" | "pending" | "active" | "past";
export function filterLoans(loans: LoanView[], f: LoanFilter) {
  if (f === "pending") return loans.filter((l) => l.status === "pending");
  if (f === "active") return loans.filter((l) => l.status === "approved");
  if (f === "past") return loans.filter((l) => ["returned", "declined", "cancelled"].includes(l.status));
  return loans;
}
export function filterOptions(loans: LoanView[]) {
  return [
    { value: "all" as const, label: "All", count: loans.length },
    { value: "pending" as const, label: "Pending", count: filterLoans(loans, "pending").length },
    { value: "active" as const, label: "Active", count: filterLoans(loans, "active").length },
    { value: "past" as const, label: "Past", count: filterLoans(loans, "past").length },
  ];
}
