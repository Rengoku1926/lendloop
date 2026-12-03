"use client";

import { useMutation, useQuery } from "convex/react";
import { Check, Inbox, PackageCheck, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { filterLoans, filterOptions, LoanCard, type LoanFilter } from "@/components/LoanCard";
import { LoadMore, useLazyList } from "@/components/ui/LazyList";
import { Segmented } from "@/components/ui/Segmented";
import { Empty, listVariants, PageHead, SkeletonList } from "@/components/ui/States";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { errorMessage } from "@/lib/format";

export default function IncomingPage() {
  const loans = useQuery(api.loans.incoming);
  const decide = useMutation(api.loans.decide);
  const markReturned = useMutation(api.loans.markReturned);
  const toast = useToast();
  const [filter, setFilter] = useState<LoanFilter>("all");
  const [busy, setBusy] = useState<Id<"loans"> | null>(null);

  async function act(id: Id<"loans">, fn: () => Promise<unknown>, ok: string) {
    setBusy(id);
    try {
      await fn();
      toast.success(ok);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  const shown = loans ? filterLoans(loans, filter) : [];
  const lazy = useLazyList(shown, 12, filter);

  return (
    <>
      <PageHead
        title="Incoming requests"
        sub="Approve or decline, then mark each loan returned once the tool is back."
        actions={loans && loans.length > 0 ? <Segmented value={filter} onChange={setFilter} options={filterOptions(loans)} /> : undefined}
      />

      {loans === undefined || loans === null ? (
        <SkeletonList />
      ) : loans.length === 0 ? (
        <Empty icon={<Inbox />} title="No requests yet" body="When someone asks to borrow one of your tools, it lands here." action={<Link href="/listings" className="btn btn-primary">See your shed</Link>} />
      ) : shown.length === 0 ? (
        <Empty icon={<Inbox />} title={`No ${filter} requests`} body="You're all caught up here." />
      ) : (
        <AnimatePresence mode="wait">
          <motion.div key={filter} className="stack gap-12" variants={listVariants} initial="hidden" animate="show" exit="exit">
            {lazy.visible.map((loan) => (
              <LoanCard
                key={loan._id}
                loan={loan}
                person={{ name: loan.borrowerName, label: "by", trusted: loan.borrowerTrusted }}
                actions={
                  loan.status === "pending" ? (
                    <>
                      <button className="btn btn-ghost btn-sm" disabled={busy === loan._id}
                        onClick={() => act(loan._id, () => decide({ loanId: loan._id, decision: "declined" }), "Request declined")}>
                        <X /> Decline
                      </button>
                      <button className="btn btn-success btn-sm" disabled={busy === loan._id}
                        onClick={() => act(loan._id, () => decide({ loanId: loan._id, decision: "approved" }), `Approved — ${loan.borrowerName.split(" ")[0]} has been notified`)}>
                        <Check /> Approve
                      </button>
                    </>
                  ) : loan.status === "approved" ? (
                    <button className="btn btn-primary btn-sm" disabled={busy === loan._id}
                      onClick={() => act(loan._id, () => markReturned({ loanId: loan._id }), "Marked as returned")}>
                      <PackageCheck /> Mark returned
                    </button>
                  ) : null
                }
              />
            ))}
          </motion.div>
        </AnimatePresence>
      )}
      {loans && shown.length > 0 && <LoadMore lazy={lazy} />}
    </>
  );
}
