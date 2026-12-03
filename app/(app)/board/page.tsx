"use client";

import { useMutation, useQuery } from "convex/react";
import { LendToolButton } from "@/components/LendTool";
import { LoadMore, useLazyList } from "@/components/ui/LazyList";
import {
  ArrowRight, ArrowUpRight, BellRing, Boxes, CalendarClock, Check, CircleAlert, Hourglass, Inbox,
  LayoutGrid, List, Package, PartyPopper, SearchX, Sparkles, X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { dueLabel, type LoanView } from "@/components/LoanCard";
import { RequestSheet, type RequestTarget } from "@/components/RequestSheet";
import { AvailabilityBadge, ToolCard } from "@/components/ToolCard";
import { Avatar } from "@/components/ui/Avatar";
import { Segmented } from "@/components/ui/Segmented";
import { Stat } from "@/components/ui/Stat";
import { Empty, itemVariants, listVariants, PageHead, SkeletonGrid } from "@/components/ui/States";
import { useToast } from "@/components/ui/Toast";
import { ToolGlyph } from "@/components/ui/ToolGlyph";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { CATEGORIES, type Category } from "@/convex/lib/validators";
import { CATEGORY_META, CONDITION_META } from "@/lib/categories";
import { activityLabel, daysFromToday, errorMessage, shortRange, timeAgo } from "@/lib/format";

export default function BoardPage() {
  return (
    <Suspense fallback={<SkeletonGrid />}>
      <Board />
    </Suspense>
  );
}

function Board() {
  const tools = useQuery(api.tools.list, {});
  const summary = useQuery(api.dashboard.summary);
  const params = useSearchParams();
  const router = useRouter();
  const q = (params.get("q") ?? "").trim().toLowerCase();

  const [category, setCategory] = useState<Category | "all">("all");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [view, setView] = useState<"grid" | "list">("grid");
  const [target, setTarget] = useState<RequestTarget | null>(null);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of tools ?? []) m.set(t.category, (m.get(t.category) ?? 0) + 1);
    return m;
  }, [tools]);

  const filtered = useMemo(
    () =>
      (tools ?? []).filter(
        (t) =>
          (category === "all" || t.category === category) &&
          (!availableOnly || !t.onLoan) &&
          (!q || t.name.toLowerCase().includes(q) || t.description.toLowerCase().includes(q) || t.ownerName.toLowerCase().includes(q)),
      ),
    [tools, category, availableOnly, q],
  );
  const gridKey = `${view}|${category}|${availableOnly}|${q}`;
  const lazy = useLazyList(filtered, 12, gridKey);
  type Tool = (typeof filtered)[number];
  const requestTool = (t: Tool) =>
    setTarget({ _id: t._id, name: t.name, category: t.category, ownerName: t.ownerName, ownerTrusted: t.ownerTrusted, onLoan: t.onLoan });
  const action = (t: Tool) =>
    t.isMine ? (
      <Link href="/listings" className="btn btn-quiet btn-sm">Manage</Link>
    ) : (
      <button className="btn btn-primary btn-sm" onClick={() => requestTool(t)}>Request</button>
    );

  return (
    <>
      <PageHead title="Dashboard" sub="Your tools, your loans and everything on the shared shelf." />

      <div className="grid-stats">
        <Stat tone="lime" label="Ready to borrow" value={tools?.filter((t) => !t.onLoan && !t.isMine).length} icon={<Sparkles />} />
        <Stat label="You're borrowing" value={summary?.borrowing} icon={<Package />} href="/requests"
          foot={<ArrowUpRight size={17} className="faint" />} />
        <Stat tone="dark" label="Waiting on your answer" value={summary?.waitingOnMe} icon={<Inbox />} href="/incoming"
          foot={<ArrowUpRight size={17} style={{ color: "rgba(255,255,255,.5)" }} />} />
        <Stat label="Lent out right now" value={summary?.lentOut} icon={<Boxes />} href="/incoming"
          foot={<ArrowUpRight size={17} className="faint" />} />
      </div>

      <div className="dash">
        <section className="panel glass" aria-label="Catalogue">
          <div className="panel-head">
            <h2 className="panel-title">
              Catalogue {tools && <span className="count">{filtered.length}</span>}
            </h2>
            <div className="row gap-8">
              <button className={`chip toggle-chip ${availableOnly ? "is-active" : ""}`} onClick={() => setAvailableOnly((v) => !v)} aria-pressed={availableOnly}>
                {availableOnly && <motion.span layoutId="avail-chip" className="chip-bg" />}
                <Hourglass /> <span>Available now</span>
              </button>
              <ViewToggle value={view} onChange={setView} />
            </div>
          </div>

          <div className="chips">
            {(["all", ...CATEGORIES] as const).map((c) => {
              const active = c === category;
              const Icon = c === "all" ? LayoutGrid : CATEGORY_META[c].Icon;
              const n = c === "all" ? tools?.length : counts.get(c);
              if (c !== "all" && !n) return null;
              return (
                <button key={c} className={`chip ${active ? "is-active" : ""}`} onClick={() => setCategory(c)}>
                  {active && <motion.span layoutId="board-chip" className="chip-bg" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
                  <Icon />
                  <span>{c === "all" ? "All" : CATEGORY_META[c].label}</span>
                  {n !== undefined && <span style={{ position: "relative", zIndex: 1, opacity: 0.55 }}>{n}</span>}
                </button>
              );
            })}
          </div>

          <div className="panel-body">
            {tools === undefined || tools === null ? (
              <SkeletonGrid count={4} height={200} />
            ) : tools.length === 0 ? (
              <Empty icon={<Boxes />} title="The shelf is empty" body="When neighbours list something it shows up here. Why not start with one of yours?"
                action={<LendToolButton className="btn btn-primary">Lend a tool</LendToolButton>} />
            ) : filtered.length === 0 ? (
              <Empty icon={<SearchX />} title="Nothing matches" body={q ? `No tools match “${q}”.` : "Try another category."}
                action={<button className="btn btn-ghost" onClick={() => { setCategory("all"); setAvailableOnly(false); router.replace("/board", { scroll: false }); }}>Clear filters</button>} />
            ) : (
              <AnimatePresence mode="wait">
                {view === "grid" ? (
                  <motion.div key={gridKey} className="grid-tools" variants={listVariants} initial="hidden" animate="show" exit="exit">
                    {lazy.visible.map((t) => (
                      <ToolCard key={t._id} tool={t} owner={{ name: t.ownerName, trusted: t.ownerTrusted, isMine: t.isMine }} footer={action(t)} />
                    ))}
                  </motion.div>
                ) : (
                  <motion.div key={gridKey} className="tool-rows" variants={listVariants} initial="hidden" animate="show" exit="exit">
                    {lazy.visible.map((t) => (
                      <motion.div key={t._id} variants={itemVariants} className="tool-row">
                        <ToolGlyph category={t.category} size="sm" />
                        <div style={{ minWidth: 0 }}>
                          <div className="mini-title">{t.name}</div>
                          <div className="mini-sub">{CATEGORY_META[t.category].label} · {CONDITION_META[t.condition].label}</div>
                        </div>
                        <div className="owner"><Avatar name={t.ownerName} size="sm" /><span>{t.isMine ? "You" : t.ownerName}</span></div>
                        <div className="avail"><AvailabilityBadge onLoan={t.onLoan} /></div>
                        {action(t)}
                      </motion.div>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            )}
            {filtered.length > 0 && <LoadMore lazy={lazy} />}
          </div>
        </section>

        <Rail />
      </div>

      <RequestSheet tool={target} onClose={() => setTarget(null)} />
    </>
  );
}

function ViewToggle({ value, onChange }: { value: "grid" | "list"; onChange: (v: "grid" | "list") => void }) {
  return (
    <div className="segmented view-toggle" role="tablist" aria-label="Layout">
      {([["grid", LayoutGrid], ["list", List]] as const).map(([v, Icon]) => (
        <button key={v} role="tab" aria-selected={value === v} aria-label={`${v} view`} className={value === v ? "is-active" : ""} onClick={() => onChange(v)}>
          {value === v && <motion.span layoutId="view-toggle" className="seg-bg" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
          <span><Icon size={16} /></span>
        </button>
      ))}
    </div>
  );
}

const railItem = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] as const } },
};

/** Right-hand column: what needs the viewer's attention. Built only from the viewer's own loans. */
function Rail() {
  const incoming = useQuery(api.loans.incoming);
  const borrowed = useQuery(api.loans.myRequests);
  const decide = useMutation(api.loans.decide);
  const toast = useToast();
  const [busy, setBusy] = useState<Id<"loans"> | null>(null);

  const waiting = (incoming ?? []).filter((l) => l.status === "pending");

  const due = useMemo(() => {
    const rows: { loan: LoanView; mine: boolean }[] = [
      ...(borrowed ?? []).filter((l) => l.status === "approved").map((loan) => ({ loan, mine: true })),
      ...(incoming ?? []).filter((l) => l.status === "approved").map((loan) => ({ loan, mine: false })),
    ];
    return rows.sort((a, b) => a.loan.endDate.localeCompare(b.loan.endDate)).slice(0, 5);
  }, [borrowed, incoming]);

  const activity = useMemo(() => {
    const seen = new Set<string>();
    return [...(incoming ?? []), ...(borrowed ?? [])]
      .filter((l) => !seen.has(l._id) && seen.add(l._id))
      .flatMap((l) => l.activity.map((a) => ({ ...a, toolName: l.toolName, id: `${l._id}-${a.at}-${a.kind}` })))
      .sort((a, b) => b.at - a.at)
      .slice(0, 5);
  }, [incoming, borrowed]);

  async function answer(id: Id<"loans">, decision: "approved" | "declined") {
    setBusy(id);
    try {
      await decide({ loanId: id, decision });
      toast.success(decision === "approved" ? "Approved. They'll get a notification." : "Request declined.");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  const loading = incoming === undefined || borrowed === undefined;

  return (
    <motion.aside className="rail" variants={listVariants} initial="hidden" animate="show" aria-label="Needs your attention">
      <motion.section variants={railItem} className="panel glass">
        <div className="panel-head">
          <h2 className="panel-title">Needs your answer {waiting.length > 0 && <span className="count" style={{ background: "var(--lime)", color: "var(--lime-ink)" }}>{waiting.length}</span>}</h2>
          <Link href="/incoming" className="panel-link">All <ArrowRight /></Link>
        </div>
        {loading ? (
          <div className="skeleton mt-16" style={{ height: 64 }} />
        ) : waiting.length === 0 ? (
          <div className="mini-empty"><PartyPopper /> You're all caught up.</div>
        ) : (
          <div className="mini-list">
            <AnimatePresence initial={false}>
              {waiting.slice(0, 4).map((l) => (
                <motion.div key={l._id} className="mini" layout exit={{ opacity: 0, height: 0, paddingTop: 0, paddingBottom: 0 }} transition={{ duration: 0.25 }}>
                  <ToolGlyph category={l.toolCategory} size="sm" />
                  <div className="mini-main">
                    <div className="mini-title">{l.toolName}</div>
                    <div className="mini-sub">{l.borrowerName.split(" ")[0]} · {shortRange(l.startDate, l.endDate)}</div>
                  </div>
                  <div className="mini-actions">
                    <button className="icon-btn danger" aria-label={`Decline ${l.toolName}`} disabled={busy === l._id} onClick={() => answer(l._id, "declined")}><X /></button>
                    <button className="icon-btn approve" aria-label={`Approve ${l.toolName}`} disabled={busy === l._id} onClick={() => answer(l._id, "approved")}><Check /></button>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </motion.section>

      <motion.section variants={railItem} className="panel glass">
        <div className="panel-head">
          <h2 className="panel-title">Due back</h2>
          <Link href="/requests" className="panel-link">My requests <ArrowRight /></Link>
        </div>
        {loading ? (
          <div className="skeleton mt-16" style={{ height: 64 }} />
        ) : due.length === 0 ? (
          <div className="mini-empty"><CalendarClock /> No active loans right now.</div>
        ) : (
          <div className="mini-list">
            {due.map(({ loan, mine }) => {
              const late = daysFromToday(loan.endDate) < 0;
              return (
                <Link key={loan._id} href={mine ? "/requests" : "/incoming"} className="mini">
                  <ToolGlyph category={loan.toolCategory} size="sm" />
                  <div className="mini-main">
                    <div className="mini-title">{loan.toolName}</div>
                    <div className="mini-sub">{mine ? `You return to ${loan.lenderName.split(" ")[0]}` : `${loan.borrowerName.split(" ")[0]} returns to you`}</div>
                  </div>
                  <span className={`badge ${late ? "badge-rose" : "badge-outline"}`}>{late && <CircleAlert />}{dueLabel(loan)?.replace("Due back ", "")}</span>
                </Link>
              );
            })}
          </div>
        )}
      </motion.section>

      <motion.section variants={railItem} className="panel glass">
        <div className="panel-head">
          <h2 className="panel-title">Automation</h2>
          <span className="tiny faint">Notifications &amp; reminders</span>
        </div>
        {loading ? (
          <div className="skeleton mt-16" style={{ height: 64 }} />
        ) : activity.length === 0 ? (
          <div className="mini-empty"><BellRing /> Nothing sent yet.</div>
        ) : (
          <div className="mini-list">
            {activity.map((a) => (
              <div key={a.id} className="mini">
                <span className={`dot-icon ${a.status === "sent" ? "ok" : "bad"}`}>{a.status === "sent" ? <BellRing /> : <CircleAlert />}</span>
                <div className="mini-main">
                  <div className="mini-title">{activityLabel(a.kind, a.status)}</div>
                  <div className="mini-sub">{a.toolName}</div>
                </div>
                <span className="tiny faint" style={{ whiteSpace: "nowrap" }}>{timeAgo(a.at)}</span>
              </div>
            ))}
          </div>
        )}
      </motion.section>
    </motion.aside>
  );
}
