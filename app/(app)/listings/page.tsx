"use client";

import { useMutation, useQuery } from "convex/react";
import { Inbox, PackagePlus, Pencil, Plus, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { AvailabilityBadge, ToolCard } from "@/components/ToolCard";
import { ToolForm, type ToolInput } from "@/components/ToolForm";
import { Confirm } from "@/components/ui/Confirm";
import { Modal } from "@/components/ui/Modal";
import { Empty, listVariants, PageHead, SkeletonGrid } from "@/components/ui/States";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { errorMessage } from "@/lib/format";

type Editing = { id: Id<"tools"> | null; initial?: ToolInput } | null;

function Listings() {
  const tools = useQuery(api.tools.mine);
  const create = useMutation(api.tools.create);
  const update = useMutation(api.tools.update);
  const remove = useMutation(api.tools.remove);
  const toast = useToast();
  const router = useRouter();
  const params = useSearchParams();
  const [editing, setEditing] = useState<Editing>(null);
  const [removing, setRemoving] = useState<{ id: Id<"tools">; name: string } | null>(null);

  // "Lend a tool" in the nav links here with ?new=1.
  useEffect(() => {
    if (params.get("new") === "1") {
      setEditing({ id: null });
      router.replace("/listings");
    }
  }, [params, router]);

  const lentOut = tools?.filter((t) => t.onLoan).length ?? 0;
  const pending = tools?.reduce((n, t) => n + t.pendingRequests, 0) ?? 0;

  return (
    <>
      <PageHead
        eyebrow="My shed"
        title={<>Things you <em>lend</em></>}
        sub={tools ? `${tools.length} listed · ${lentOut} out right now · ${pending} waiting for your answer` : " "}
        actions={<button className="btn btn-primary" onClick={() => setEditing({ id: null })}><Plus /> Lend a tool</button>}
      />

      {tools === undefined || tools === null ? (
        <SkeletonGrid count={3} />
      ) : tools.length === 0 ? (
        <Empty
          icon={<PackagePlus />}
          title="Your shed is empty"
          body="List a tool you rarely use. Neighbours can request it, and you approve every loan."
          action={<button className="btn btn-primary" onClick={() => setEditing({ id: null })}><Plus /> Lend your first tool</button>}
        />
      ) : (
        <AnimatePresence mode="wait">
          <motion.div key={"shed"} className="grid-tools" variants={listVariants} initial="hidden" animate="show" exit="exit">
            {tools.map((t) => (
              <ToolCard
                key={t._id}
                tool={t}
                aside={
                  <div className="stack gap-6" style={{ alignItems: "flex-end" }}>
                    <AvailabilityBadge onLoan={t.onLoan} />
                    {t.pendingRequests > 0 && (
                      <Link href="/incoming" className="badge badge-dark"><Inbox /> {t.pendingRequests} pending</Link>
                    )}
                  </div>
                }
                footer={
                  <div className="row gap-8" style={{ marginLeft: "auto" }}>
                    <button className="icon-btn" aria-label={`Edit ${t.name}`} onClick={() => setEditing({ id: t._id, initial: { name: t.name, category: t.category, condition: t.condition, description: t.description } })}>
                      <Pencil />
                    </button>
                    <button className="icon-btn danger" aria-label={`Remove ${t.name}`} onClick={() => setRemoving({ id: t._id, name: t.name })}>
                      <Trash2 />
                    </button>
                  </div>
                }
              />
            ))}
          </motion.div>
        </AnimatePresence>
      )}

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        wide
        title={editing?.id ? "Edit listing" : "Lend a tool"}
        subtitle={editing?.id ? "Changes show on the board straight away." : "Neighbours see the name, category, condition and description — never your email."}
      >
        {editing && (
          <ToolForm
            key={editing.id ?? "new"}
            initial={editing.initial}
            submitLabel={editing.id ? "Save changes" : "List tool"}
            onCancel={() => setEditing(null)}
            onSubmit={async (input) => {
              if (editing.id) {
                await update({ toolId: editing.id, ...input });
                toast.success("Listing updated");
              } else {
                await create(input);
                toast.success(`${input.name} is on the board`);
              }
              setEditing(null);
            }}
          />
        )}
      </Modal>

      <Confirm
        open={!!removing}
        onClose={() => setRemoving(null)}
        danger
        title={`Remove ${removing?.name ?? ""}?`}
        body="It disappears from the board, and any pending requests are declined automatically. Past loans stay in your history."
        confirmLabel="Remove listing"
        onConfirm={async () => {
          if (!removing) return;
          try {
            await remove({ toolId: removing.id });
            toast.success("Listing removed");
          } catch (e) {
            toast.error(errorMessage(e));
          }
        }}
      />
    </>
  );
}

export default function ListingsPage() {
  return (
    <Suspense fallback={<SkeletonGrid count={3} />}>
      <Listings />
    </Suspense>
  );
}
