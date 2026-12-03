"use client";

import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { LoanCard } from "@/components/LoanCard";
import { api } from "@/convex/_generated/api";
import { errorMessage } from "@/lib/format";

export default function IncomingPage() {
  const loans = useQuery(api.loans.incoming);
  const decide = useMutation(api.loans.decide);
  const markReturned = useMutation(api.loans.markReturned);
  const [error, setError] = useState<string | null>(null);
  const run = (p: Promise<unknown>) => {
    setError(null);
    p.catch((e) => setError(errorMessage(e)));
  };

  return (
    <main>
      <h1>Incoming requests</h1>
      <p className="muted">Requests to borrow your tools.</p>
      {error && <div className="error">{error}</div>}
      {loans === undefined || loans === null ? (
        <p className="muted">Loading…</p>
      ) : loans.length === 0 ? (
        <p className="muted">No requests for your tools yet.</p>
      ) : (
        <div className="list">
          {loans.map((loan) => (
            <LoanCard
              key={loan._id}
              loan={loan}
              who={<>requested by {loan.borrowerName}</>}
              actions={
                loan.status === "pending" ? (
                  <>
                    <button className="primary" onClick={() => run(decide({ loanId: loan._id, decision: "approved" }))}>
                      Approve
                    </button>
                    <button className="danger" onClick={() => run(decide({ loanId: loan._id, decision: "declined" }))}>
                      Decline
                    </button>
                  </>
                ) : loan.status === "approved" ? (
                  <button onClick={() => run(markReturned({ loanId: loan._id }))}>Mark returned</button>
                ) : null
              }
            />
          ))}
        </div>
      )}
    </main>
  );
}
