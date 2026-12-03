"use client";

import { useMutation, useQuery } from "convex/react";
import { Activity, BellRing, CircleAlert, CircleCheck, Package, ShieldCheck, Trash2, Users, Workflow } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { statusBadge } from "@/components/LoanCard";
import { Avatar } from "@/components/ui/Avatar";
import { Confirm } from "@/components/ui/Confirm";
import { Stat } from "@/components/ui/Stat";
import { Empty, PageHead, SkeletonList } from "@/components/ui/States";
import { useToast } from "@/components/ui/Toast";
import { ToolGlyph } from "@/components/ui/ToolGlyph";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { errorMessage, prettyRange, timeAgo } from "@/lib/format";

/** Every query here calls requireAdmin on the server; this page is just a view. */
export default function AdminPage() {
  const me = useQuery(api.users.me);
  if (me === undefined) return <SkeletonList />;
  if (me?.role !== "admin") {
    return <Empty icon={<ShieldCheck />} title="Admins only" body="This area is for neighbourhood admins. Ask one to add your email to ADMIN_EMAILS." />;
  }
  return <AdminDashboard />;
}

function Section({ title, sub, children, delay = 0 }: { title: string; sub?: string; children: React.ReactNode; delay?: number }) {
  return (
    <motion.section
      className="glass card section"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="section-head">
        <div>
          <h2 className="h2">{title}</h2>
          {sub && <p className="small muted" style={{ margin: "4px 0 0" }}>{sub}</p>}
        </div>
      </div>
      {children}
    </motion.section>
  );
}

function AdminDashboard() {
  const users = useQuery(api.admin.users);
  const loans = useQuery(api.loans.all);
  const failures = useQuery(api.admin.recentFailures);
  const tools = useQuery(api.tools.list, {});
  const setTrusted = useMutation(api.admin.setTrustedLender);
  const removeTool = useMutation(api.tools.remove);
  const toast = useToast();
  const [removing, setRemoving] = useState<{ id: Id<"tools">; name: string } | null>(null);

  const activeLoans = loans?.filter((l) => l.status === "approved").length;

  return (
    <>
      <PageHead eyebrow="Admin" title={<>Neighbourhood <em>overview</em></>} sub="Moderate listings, recognise trusted lenders and keep an eye on automations." />

      <div className="grid-stats">
        <Stat label="Neighbours" value={users?.length} icon={<Users />} />
        <Stat tone="lime" label="Live listings" value={tools?.length} icon={<Package />} />
        <Stat label="Active loans" value={activeLoans} icon={<Activity />} />
        <Stat tone="dark" label="Automation failures" value={failures?.length} icon={<Workflow />} />
      </div>

      <Section title="Automation health" sub="Failed n8n runs and notifications. Nothing fails silently." delay={0.05}>
        {failures === undefined ? null : failures.length === 0 ? (
          <div className="tile row gap-12" style={{ background: "var(--mint-soft)", borderColor: "transparent" }}>
            <CircleCheck color="var(--mint)" size={20} />
            <span style={{ color: "var(--mint)", fontWeight: 500 }}>All automations healthy</span>
          </div>
        ) : (
          <div className="stack gap-8">
            {failures.map((f) => (
              <div key={f._id} className="tile row gap-12">
                <span className="glyph glyph-sm" style={{ background: "var(--rose-soft)", color: "var(--rose)", boxShadow: "none" }}><CircleAlert /></span>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 500 }}>{f.kind.replace(/_/g, " ")}</div>
                  <div className="small muted" style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{f.detail ?? "No detail"}</div>
                </div>
                <span className="badge badge-outline">{f.attempts} {f.attempts === 1 ? "attempt" : "attempts"}</span>
                <span className="small faint" style={{ whiteSpace: "nowrap" }}>{timeAgo(f.at)}</span>
              </div>
            ))}
          </div>
        )}
      </Section>

      <Section title="Lenders" sub="Trusted lenders get a badge on every listing." delay={0.1}>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Neighbour</th><th>Role</th><th>Listings</th><th style={{ textAlign: "right" }}>Trusted lender</th></tr></thead>
            <tbody>
              {users?.map((u) => (
                <tr key={u._id}>
                  <td><div className="person"><Avatar name={u.name} /><span className="name">{u.name}</span></div></td>
                  <td>{u.role === "admin" ? <span className="badge badge-dark">Admin</span> : <span className="badge">Member</span>}</td>
                  <td className="num">{u.listings}</td>
                  <td style={{ textAlign: "right" }}>
                    <button
                      className="switch"
                      role="switch"
                      aria-checked={u.trustedLender}
                      aria-label={`Trusted lender: ${u.name}`}
                      onClick={() =>
                        setTrusted({ userId: u._id, trusted: !u.trustedLender })
                          .then(() => toast.success(u.trustedLender ? `${u.name} is no longer trusted` : `${u.name} is now a Trusted Lender`))
                          .catch((e) => toast.error(errorMessage(e)))
                      }
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="Listings" sub="Remove anything that shouldn't be on the board." delay={0.15}>
        {tools?.length === 0 ? <p className="muted small">No listings yet.</p> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Tool</th><th>Owner</th><th>Status</th><th /></tr></thead>
              <tbody>
                {tools?.map((t) => (
                  <tr key={t._id}>
                    <td><div className="row gap-12"><ToolGlyph category={t.category} size="sm" /><span style={{ fontWeight: 500 }}>{t.name}</span></div></td>
                    <td><div className="person"><Avatar name={t.ownerName} size="sm" /><span className="name">{t.ownerName}</span></div></td>
                    <td>{t.onLoan ? <span className="badge badge-amber"><span className="dot" /> On loan</span> : <span className="badge badge-mint"><span className="dot" /> Available</span>}</td>
                    <td style={{ textAlign: "right" }}>
                      <button className="icon-btn danger" aria-label={`Remove ${t.name}`} onClick={() => setRemoving({ id: t._id, name: t.name })}><Trash2 /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <Section title="All loans" sub="Every request across the neighbourhood, newest first." delay={0.2}>
        {loans?.length === 0 ? <p className="muted small">No loans yet.</p> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Tool</th><th>Borrower</th><th>Lender</th><th>Dates</th><th>Status</th><th>Last automation</th></tr></thead>
              <tbody>
                {loans?.map((l) => (
                  <tr key={l._id}>
                    <td><div className="row gap-12"><ToolGlyph category={l.toolCategory} size="sm" /><span style={{ fontWeight: 500 }}>{l.toolName}</span></div></td>
                    <td>{l.borrowerName}</td>
                    <td>{l.lenderName}</td>
                    <td className="small" style={{ whiteSpace: "nowrap" }}>{prettyRange(l.startDate, l.endDate)}</td>
                    <td>{statusBadge(l)}</td>
                    <td className="small muted">
                      {l.activity[0] ? (
                        <span className="row gap-6"><BellRing size={14} color={l.activity[0].status === "sent" ? "var(--mint)" : "var(--rose)"} />
                          {l.activity[0].kind === "overdue_reminder" ? "Reminder" : "Notification"} {l.activity[0].status} {timeAgo(l.activity[0].at)}</span>
                      ) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <Confirm
        open={!!removing}
        onClose={() => setRemoving(null)}
        danger
        title={`Remove ${removing?.name ?? ""}?`}
        body="The listing is hidden from everyone and pending requests are declined. Loan history is kept."
        confirmLabel="Remove listing"
        onConfirm={async () => {
          if (!removing) return;
          try {
            await removeTool({ toolId: removing.id });
            toast.success("Listing removed");
          } catch (e) {
            toast.error(errorMessage(e));
          }
        }}
      />
    </>
  );
}
