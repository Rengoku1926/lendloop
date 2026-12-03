"use client";

import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { LoanCard } from "@/components/LoanCard";
import { api } from "@/convex/_generated/api";
import { errorMessage } from "@/lib/format";

export default function MyRequestsPage() {
  const loans = useQuery(api.loans.myRequests);
  const cancel = useMutation(api.loans.cancel);
  const [error, setError] = useState<string | null>(null);

  return (
    <main>
      <h1>My requests</h1>
      <p className="muted">Things you&apos;ve asked to borrow.</p>
      {error && <div className="error">{error}</div>}
      {loans === undefined || loans === null ? (
        <p className="muted">Loading…</p>
      ) : loans.length === 0 ? (
        <p className="muted">No requests yet. Find something on the board.</p>
      ) : (
        <div className="list">
          {loans.map((loan) => (
            <LoanCard
              key={loan._id}
              loan={loan}
              who={
                <>
                  from {loan.lenderName}
                  {loan.lenderTrusted && <span className="pill trusted"> Trusted Lender</span>}
                </>
              }
              actions={
                loan.status === "pending" && (
                  <button
                    onClick={() => cancel({ loanId: loan._id }).catch((e) => setError(errorMessage(e)))}
                  >
                    Cancel request
                  </button>
                )
              }
            />
          ))}
        </div>
      )}
    </main>
  );
}
