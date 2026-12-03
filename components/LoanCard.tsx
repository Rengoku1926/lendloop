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

const stamp = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
const dateOnly = (iso: string) => stamp.format(new Date(`${iso}T00:00:00`));

/** Requested → Approved → Returned, with when each step happened (or what is expected next). */
function Steps({ loan }: { loan: LoanView }) {
  const { status } = loan;
  const bad = status === "declined" || status === "cancelled";
  // The step being waited on; everything before it has happened.
  const current = status === "pending" ? 1 : status === "approved" ? 2 : 99;
  const steps = [
    { label: "Requested", time: stamp.format(Math.min(loan._creationTime, loan.decidedAt ?? Infinity, loan.returnedAt ?? Infinity)) },
    {
      label: bad ? (status === "declined" ? "Declined" : "Cancelled") : "Approved",
      time: loan.decidedAt ? stamp.format(loan.decidedAt) : "Waiting",
    },
    ...(bad
      ? []
      : [{
          label: "Returned",
          time: loan.returnedAt ? stamp.format(loan.returnedAt) : `Due ${dateOnly(loan.endDate)}`,
        }]),
  ];
  return (
    <div className="steps" aria-label={`Status: ${status}`}>
      {steps.map(({ label, time }, i) => {
        const state = bad && i === 1 ? "bad" : i < current ? "done" : i === current ? "current" : "";
        const fill = state === "done" || state === "bad" ? "full" : state === "current" ? "half" : "";
        return (
          <div key={label} style={{ display: "contents" }}>
            {i > 0 && (
              <span className={`step-line ${fill}`}>
                {fill && (
                  <motion.span
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 0.6, delay: 0.15 + i * 0.12, ease: [0.22, 1, 0.36, 1] }}
                  />
                )}
              </span>
            )}
            <span className={`step ${state}`}>
              <span className="pip">{state === "done" ? <Check strokeWidth={3} /> : state === "bad" ? <X strokeWidth={3} /> : null}</span>
              <span className="step-name">{label}</span>
              <span className="step-time">{time}</span>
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
  const days = dayCount(loan.startDate, loan.endDate);
  return (
    <motion.article variants={itemVariants} className={`loan glass ${actions ? "" : "no-actions"}`}>
      <div className="loan-col loan-id">
        <ToolGlyph category={loan.toolCategory} />
        <div className="loan-id-text">
          <h3 className="title">{loan.toolName}</h3>
          <div className="loan-person">
            <Avatar name={person.name} size="sm" />
            {person.label} <strong>{person.name}</strong>
            {person.trusted && <ShieldCheck color="var(--mint)" aria-label="Trusted lender" />}
          </div>
          <div className="loan-sub">
            <CalendarDays /> {prettyRange(loan.startDate, loan.endDate)}
            <span className="faint">· {days} {days === 1 ? "day" : "days"}</span>
          </div>
          {due && <div className={`loan-sub ${loan.overdue ? "late" : ""}`}><Clock /> {due}</div>}
        </div>
      </div>

      <div className="loan-col loan-track">
        <div className="loan-track-head">
          {last ? (
            <span className={`activity ${last.status === "sent" ? "ok" : "bad"}`}>
              {last.status === "sent" ? <BellRing /> : <CircleAlert />}
              {last.kind === "overdue_reminder" ? "Reminder" : "Notification"} {last.status === "sent" ? "sent" : "failed"} {timeAgo(last.at)}
            </span>
          ) : <span />}
          {statusBadge(loan)}
        </div>
        <Steps loan={loan} />
      </div>

      {actions && <div className="loan-col loan-actions">{actions}</div>}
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
