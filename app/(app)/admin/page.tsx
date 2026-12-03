"use client";

import { useMutation, useQuery } from "convex/react";
import {
  Activity, BellRing, Bot, CircleAlert, CircleCheck, FileClock, Gauge, Package, RotateCw, ShieldCheck, Trash2, Users, Workflow,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { statusBadge } from "@/components/LoanCard";
import { Avatar } from "@/components/ui/Avatar";
import { Confirm } from "@/components/ui/Confirm";
import { LoadMore, useLazyList } from "@/components/ui/LazyList";
import { Segmented } from "@/components/ui/Segmented";
import { Stat } from "@/components/ui/Stat";
import { Empty, PageHead, SkeletonList } from "@/components/ui/States";
import { useToast } from "@/components/ui/Toast";
import { ToolGlyph } from "@/components/ui/ToolGlyph";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { errorMessage, prettyRange, timeAgo } from "@/lib/format";

type Tab = "overview" | "audit" | "automation" | "ai";

/** Every query here calls requireAdmin on the server; this page is just a view. */
export default function AdminPage() {
  const me = useQuery(api.users.me);
  const [tab, setTab] = useState<Tab>("overview");
  if (me === undefined) return <SkeletonList />;
  if (me?.role !== "admin") {
    return <Empty icon={<ShieldCheck />} title="Admins only" body="This area is for neighbourhood admins. Ask one to add your email to ADMIN_EMAILS." />;
  }
  return (
    <>
      <PageHead
        title="Admin"
        sub="Moderation, audit trail, automation health and AI usage."
        actions={
          <Segmented
            value={tab}
            onChange={setTab}
            options={[
              { value: "overview", label: "Overview" },
              { value: "audit", label: "Audit log" },
              { value: "automation", label: "Automation" },
              { value: "ai", label: "AI" },
            ]}
          />
        }
      />
      <AnimatePresence mode="wait">
        <motion.div key={tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}>
          {tab === "overview" && <Overview />}
          {tab === "audit" && <AuditLog />}
          {tab === "automation" && <Automation />}
          {tab === "ai" && <AiUsage />}
        </motion.div>
      </AnimatePresence>
    </>
  );
}

function Section({ title, sub, aside, children }: { title: string; sub?: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="panel glass section">
      <div className="section-head">
        <div>
          <h2 className="panel-title">{title}</h2>
          {sub && <p className="small muted" style={{ margin: "4px 0 0" }}>{sub}</p>}
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

/* ── Overview ──────────────────────────────────────────────────────────── */
function Overview() {
  const users = useQuery(api.admin.users);
  const loans = useQuery(api.loans.all);
  const failures = useQuery(api.admin.recentFailures);
  const tools = useQuery(api.tools.list, {});
  const setTrusted = useMutation(api.admin.setTrustedLender);
  const removeTool = useMutation(api.tools.remove);
  const toast = useToast();
  const [removing, setRemoving] = useState<{ id: Id<"tools">; name: string } | null>(null);
  const lazyTools = useLazyList(tools ?? [], 10);
  const lazyLoans = useLazyList(loans ?? [], 10);

  return (
    <>
      <div className="grid-stats">
        <Stat label="Neighbours" value={users?.length} icon={<Users />} />
        <Stat tone="lime" label="Live listings" value={tools?.length} icon={<Package />} />
        <Stat label="Active loans" value={loans?.filter((l) => l.status === "approved").length} icon={<Activity />} />
        <Stat tone="dark" label="Automation failures" value={failures?.length} icon={<Workflow />} />
      </div>

      <Section title="Lenders" sub="Trusted lenders get a badge on every listing. Every change is audited.">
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

      <Section title="Listings" sub="Remove anything that shouldn't be on the board.">
        {tools?.length === 0 ? <p className="muted small">No listings yet.</p> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Tool</th><th>Owner</th><th>Status</th><th /></tr></thead>
              <tbody>
                {lazyTools.visible.map((t) => (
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
            <LoadMore lazy={lazyTools} />
          </div>
        )}
      </Section>

      <Section title="All loans" sub="Every request across the neighbourhood, newest first.">
        {loans?.length === 0 ? <p className="muted small">No loans yet.</p> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Tool</th><th>Borrower</th><th>Lender</th><th>Dates</th><th>Status</th><th>Last automation</th></tr></thead>
              <tbody>
                {lazyLoans.visible.map((l) => (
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
            <LoadMore lazy={lazyLoans} />
          </div>
        )}
      </Section>

      <Confirm
        open={!!removing}
        onClose={() => setRemoving(null)}
        danger
        title={`Remove ${removing?.name ?? ""}?`}
        body="The listing is hidden from everyone and pending requests are declined. Loan history is kept, and the removal is written to the audit log."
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

/* ── Audit log ─────────────────────────────────────────────────────────── */
const AUDIT_FILTERS = [
  { value: "", label: "All" },
  { value: "loan.", label: "Loans" },
  { value: "tool.", label: "Listings" },
  { value: "user.", label: "People" },
  { value: "automation.", label: "Automation" },
  { value: "ai.", label: "AI" },
] as const;

const ACTION_TONE: Record<string, string> = {
  approved: "badge-mint", returned: "badge-mint", created: "badge-lime", trusted: "badge-mint",
  declined: "badge-rose", removed: "badge-rose", moderated: "badge-rose", cancelled: "badge-outline",
  auto_declined: "badge-amber", retried: "badge-sky", requested: "badge-sky", data_exported: "badge-violet",
};

function AuditLog() {
  const [prefix, setPrefix] = useState<(typeof AUDIT_FILTERS)[number]["value"]>("");
  const rows = useQuery(api.admin.auditLog, { prefix: prefix || undefined });
  const lazy = useLazyList(rows ?? [], 15, prefix);

  return (
    <Section
      title="Audit log"
      sub="Append-only record of every change: who, what and when. Written in the same transaction as the change itself."
      aside={<div className="chips">{AUDIT_FILTERS.map((f) => (
        <button key={f.label} className={`chip ${prefix === f.value ? "is-active" : ""}`} onClick={() => setPrefix(f.value)}>
          {prefix === f.value && <motion.span layoutId="audit-chip" className="chip-bg" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
          <span>{f.label}</span>
        </button>
      ))}</div>}
    >
      {rows === undefined ? <SkeletonList /> : rows.length === 0 ? (
        <div className="mini-empty"><FileClock /> No entries yet. Approve, list or remove something and it shows up here.</div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>When</th><th>Who</th><th>Action</th><th>What happened</th></tr></thead>
            <tbody>
              {lazy.visible.map((r) => {
                const verb = r.action.split(".")[1] ?? "";
                return (
                  <tr key={r._id}>
                    <td className="small muted" style={{ whiteSpace: "nowrap" }} title={new Date(r.at).toLocaleString()}>{timeAgo(r.at)}</td>
                    <td>
                      {r.actor === "system" ? (
                        <span className="row gap-8"><span className="dot-icon"><Bot /></span><span className="small">System</span></span>
                      ) : (
                        <div className="person"><Avatar name={r.actorName} size="sm" /><span className="name">{r.actorName}</span>{r.actor === "admin" && <span className="badge badge-dark">Admin</span>}</div>
                      )}
                    </td>
                    <td><span className={`badge ${ACTION_TONE[verb] ?? ""}`}><code style={{ background: "none", padding: 0, color: "inherit" }}>{r.action}</code></span></td>
                    <td className="small">{r.summary}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <LoadMore lazy={lazy} />
        </div>
      )}
    </Section>
  );
}

/* ── Automation ────────────────────────────────────────────────────────── */
function Automation() {
  const health = useQuery(api.admin.automationHealth);
  const failures = useQuery(api.admin.recentFailures);
  const retry = useMutation(api.admin.retryNotification);
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const max = Math.max(1, ...(health?.days ?? []).map((d) => d.sent + d.failed));

  return (
    <>
      <div className="grid-stats">
        <Stat tone="lime" label="Delivery success (7 days)" value={health?.successRate == null ? undefined : Math.round(health.successRate * 100)} icon={<Gauge />} foot={<span className="small" style={{ fontWeight: 600 }}>%</span>} />
        <Stat label="Notifications sent" value={health?.notifications.sent} icon={<BellRing />} />
        <Stat label="Reminders sent" value={health?.reminders.sent} icon={<RotateCw />} />
        <Stat tone="dark" label="Needed a retry" value={health?.retried} icon={<Workflow />} />
      </div>

      <Section title="Last 7 days" sub="n8n deliveries per day. Convex retries with backoff (30 s, 1 m, 2 m, 4 m) before recording a failure.">
        <div className="bars">
          {(health?.days ?? []).map((d, i) => (
            <div key={d.day} className="bar-col" title={`${d.day}: ${d.sent} sent, ${d.failed} failed`}>
              <div className="bar-stack">
                <motion.div className="bar failed" initial={{ height: 0 }} animate={{ height: `${(d.failed / max) * 100}%` }} transition={{ delay: i * 0.05, duration: 0.6, ease: [0.22, 1, 0.36, 1] }} />
                <motion.div className="bar sent" initial={{ height: 0 }} animate={{ height: `${(d.sent / max) * 100}%` }} transition={{ delay: i * 0.05, duration: 0.6, ease: [0.22, 1, 0.36, 1] }} />
              </div>
              <span className="tiny faint">{new Date(`${d.day}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" })}</span>
            </div>
          ))}
        </div>
        <div className="row gap-16 mt-16 tiny muted"><span className="row gap-6"><i className="legend sent" /> Delivered</span><span className="row gap-6"><i className="legend failed" /> Failed</span></div>
      </Section>

      <Section title="Failures" sub="Nothing fails silently. Loan notifications can be re-sent; reminders re-run on the next daily schedule.">
        {failures === undefined ? null : failures.length === 0 ? (
          <div className="mini-empty"><CircleCheck /> All automations healthy.</div>
        ) : (
          <div className="mini-list">
            {failures.map((f) => (
              <div key={f._id} className="mini">
                <span className="dot-icon bad"><CircleAlert /></span>
                <div className="mini-main">
                  <div className="mini-title">{f.kind.replace(/_/g, " ")}</div>
                  <div className="mini-sub">{f.detail ?? "No detail"}</div>
                </div>
                <span className="badge badge-outline">{f.attempts} {f.attempts === 1 ? "attempt" : "attempts"}</span>
                <span className="tiny faint" style={{ whiteSpace: "nowrap" }}>{timeAgo(f.at)}</span>
                {f.retryable && (
                  <button
                    className="btn btn-ghost btn-sm"
                    disabled={busy === f._id}
                    onClick={async () => {
                      setBusy(f._id);
                      try {
                        await retry({ eventId: f._id });
                        toast.success("Re-sent. Watch for it to turn green.");
                      } catch (e) {
                        toast.error(errorMessage(e));
                      } finally {
                        setBusy(null);
                      }
                    }}
                  >
                    <RotateCw className={busy === f._id ? "spin" : ""} /> Retry
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </Section>
    </>
  );
}

/* ── AI usage ──────────────────────────────────────────────────────────── */
const AI_STATUS: Record<string, { label: string; tone: string }> = {
  ok: { label: "Drafted", tone: "badge-mint" },
  blocked_input: { label: "Blocked input", tone: "badge-amber" },
  blocked_output: { label: "Blocked output", tone: "badge-amber" },
  refused: { label: "Refused", tone: "badge-rose" },
  rate_limited: { label: "Rate limited", tone: "badge-violet" },
  disabled: { label: "Not configured", tone: "badge-outline" },
  error: { label: "Error", tone: "badge-rose" },
};

function AiUsage() {
  const usage = useQuery(api.admin.aiUsage);
  const blocked = usage ? (usage.byStatus.blocked_input ?? 0) + (usage.byStatus.blocked_output ?? 0) + (usage.byStatus.refused ?? 0) : undefined;
  return (
    <>
      <div className="grid-stats">
        <Stat tone="lime" label="Drafts (7 days)" value={usage?.byStatus.ok ?? (usage ? 0 : undefined)} icon={<Bot />} />
        <Stat label="Stopped by guardrails" value={blocked} icon={<ShieldCheck />} />
        <Stat label="p95 latency (ms)" value={usage?.p95 ?? (usage ? 0 : undefined)} icon={<Gauge />} />
        <Stat tone="dark" label="Tokens used" value={usage ? usage.inputTokens + usage.outputTokens : undefined} icon={<Activity />} />
      </div>
      <Section title="Recent AI requests" sub="Metadata only: outcome, reason and latency. Prompts and drafts are never stored.">
        {!usage ? <SkeletonList /> : usage.recent.length === 0 ? (
          <div className="mini-empty"><Bot /> No AI requests yet. Try “Draft with AI” when listing a tool.</div>
        ) : (
          <div className="mini-list">
            {usage.recent.map((r) => (
              <div key={r._id} className="mini">
                <span className={`dot-icon ${r.status === "ok" ? "ok" : "bad"}`}><Bot /></span>
                <div className="mini-main">
                  <span className={`badge ${AI_STATUS[r.status]?.tone ?? ""}`}>{AI_STATUS[r.status]?.label ?? r.status}</span>
                  {r.reason && <div className="mini-sub" style={{ marginTop: 4 }}>{r.reason}</div>}
                </div>
                {r.latencyMs != null && <span className="tiny faint">{r.latencyMs} ms</span>}
                <span className="tiny faint" style={{ whiteSpace: "nowrap" }}>{timeAgo(r.at)}</span>
              </div>
            ))}
          </div>
        )}
      </Section>
    </>
  );
}
