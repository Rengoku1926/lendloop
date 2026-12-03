"use client";

import type { FunctionReturnType } from "convex/server";
import type { ReactNode } from "react";
import type { api } from "@/convex/_generated/api";
import { activityLabel, timeAgo } from "@/lib/format";

export type LoanView = NonNullable<FunctionReturnType<typeof api.loans.myRequests>>[number];

const STATUS_CLASS: Record<string, string> = {
  pending: "",
  approved: "ok",
  returned: "",
  declined: "warn",
  cancelled: "",
};

export function LoanCard({ loan, who, actions }: { loan: LoanView; who: ReactNode; actions?: ReactNode }) {
  return (
    <div className="card">
      <div className="row">
        <h3>{loan.toolName}</h3>
        <span className={`pill ${loan.overdue ? "warn" : STATUS_CLASS[loan.status]}`}>
          {loan.overdue ? "overdue" : loan.status}
        </span>
      </div>
      <div className="muted">
        {loan.startDate} → {loan.endDate} · {who}
      </div>
      {loan.activity.length > 0 && (
        <div className="activity">
          {loan.activity.map((a, i) => (
            <div key={i}>
              {activityLabel(a.kind, a.status)} {timeAgo(a.at)}
            </div>
          ))}
        </div>
      )}
      {actions && <div className="row">{actions}</div>}
    </div>
  );
}
