"use client";

import { useMutation, useQuery } from "convex/react";
import { Compass, Undo2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { filterLoans, filterOptions, LoanCard, type LoanFilter } from "@/components/LoanCard";
import { Confirm } from "@/components/ui/Confirm";
import { LoadMore, useLazyList } from "@/components/ui/LazyList";
import { Segmented } from "@/components/ui/Segmented";
import { Empty, listVariants, PageHead, SkeletonList } from "@/components/ui/States";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { errorMessage } from "@/lib/format";

export default function BorrowingPage() {
  const loans = useQuery(api.loans.myRequests);
  const cancel = useMutation(api.loans.cancel);
  const toast = useToast();
  const [filter, setFilter] = useState<LoanFilter>("all");
  const [cancelling, setCancelling] = useState<{ id: Id<"loans">; name: string } | null>(null);

  const shown = loans ? filterLoans(loans, filter) : [];
  const lazy = useLazyList(shown, 12, filter);

  return (
    <>
      <PageHead
        title="My requests"
        sub="Everything you've asked for, from request to return."
        actions={loans && loans.length > 0 ? <Segmented value={filter} onChange={setFilter} options={filterOptions(loans)} /> : undefined}
      />

      {loans === undefined || loans === null ? (
        <SkeletonList />
      ) : loans.length === 0 ? (
        <Empty icon={<Compass />} title="Nothing borrowed yet" body="Find something on the board and pick your dates. The lender gets a notification right away." action={<Link href="/board" className="btn btn-primary">Explore the board</Link>} />
      ) : shown.length === 0 ? (
        <Empty icon={<Compass />} title={`No ${filter} requests`} body="Switch tabs to see the rest." />
      ) : (
        <AnimatePresence mode="wait">
          <motion.div key={filter} className="stack gap-12" variants={listVariants} initial="hidden" animate="show" exit="exit">
            {lazy.visible.map((loan) => (
              <LoanCard
                key={loan._id}
                loan={loan}
                person={{ name: loan.lenderName, label: "from", trusted: loan.lenderTrusted }}
                actions={
                  loan.status === "pending" && (
                    <button className="btn btn-ghost btn-sm" onClick={() => setCancelling({ id: loan._id, name: loan.toolName })}>
                      <Undo2 /> Withdraw
                    </button>
                  )
                }
              />
            ))}
          </motion.div>
        </AnimatePresence>
      )}
      {loans && shown.length > 0 && <LoadMore lazy={lazy} />}

      <Confirm
        open={!!cancelling}
        onClose={() => setCancelling(null)}
        title="Withdraw this request?"
        body={`The lender will be told you no longer need the ${cancelling?.name ?? "tool"}.`}
        confirmLabel="Withdraw request"
        danger
        onConfirm={async () => {
          if (!cancelling) return;
          try {
            await cancel({ loanId: cancelling.id });
            toast.success("Request withdrawn");
          } catch (e) {
            toast.error(errorMessage(e));
          }
        }}
      />
    </>
  );
}
