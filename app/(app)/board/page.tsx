"use client";

import { useQuery } from "convex/react";
import { ArrowUpRight, Boxes, Hourglass, Inbox, LayoutGrid, Search, SearchX, Sparkles } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { RequestSheet, type RequestTarget } from "@/components/RequestSheet";
import { ToolCard } from "@/components/ToolCard";
import { Stat } from "@/components/ui/Stat";
import { Empty, listVariants, PageHead, SkeletonGrid } from "@/components/ui/States";
import { api } from "@/convex/_generated/api";
import { CATEGORIES, type Category } from "@/convex/lib/validators";
import { CATEGORY_META } from "@/lib/categories";
import { greeting } from "@/lib/format";

export default function BoardPage() {
  const tools = useQuery(api.tools.list, {});
  const summary = useQuery(api.dashboard.summary);
  const [category, setCategory] = useState<Category | "all">("all");
  const [query, setQuery] = useState("");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [target, setTarget] = useState<RequestTarget | null>(null);
  // Re-run the grid's enter animation only once typing pauses, not on every keystroke.
  const [settledQuery, setSettledQuery] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setSettledQuery(query.trim().toLowerCase()), 220);
    return () => clearTimeout(t);
  }, [query]);
  const gridKey = `${category}|${availableOnly}|${settledQuery}`;

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of tools ?? []) m.set(t.category, (m.get(t.category) ?? 0) + 1);
    return m;
  }, [tools]);

  const filtered = useMemo(() => {
    const q = settledQuery;
    return (tools ?? []).filter(
      (t) =>
        (category === "all" || t.category === category) &&
        (!availableOnly || !t.onLoan) &&
        (!q || t.name.toLowerCase().includes(q) || t.description.toLowerCase().includes(q) || t.ownerName.toLowerCase().includes(q)),
    );
  }, [tools, category, settledQuery, availableOnly]);

  const availableCount = tools?.filter((t) => !t.onLoan && !t.isMine).length;

  return (
    <>
      <PageHead
        eyebrow={summary ? `${greeting()}, ${summary.firstName}` : " "}
        title={<>What do you <em>need</em> today?</>}
        sub="Everything your neighbours are happy to lend. Request dates, and they'll get a notification straight away."
      />

      <div className="grid-stats">
        <Stat tone="lime" label="Ready to borrow" value={availableCount} icon={<Sparkles />} />
        <Stat label="You're borrowing" value={summary?.borrowing} icon={<Boxes />} href="/requests"
          foot={summary?.overdue ? <span className="badge badge-rose">{summary.overdue} overdue</span> : <ArrowUpRight size={18} className="faint" />} />
        <Stat tone="dark" label="Requests waiting on you" value={summary?.waitingOnMe} icon={<Inbox />} href="/incoming"
          foot={<ArrowUpRight size={18} style={{ color: "rgba(255,255,255,.5)" }} />} />
        <Stat label="Tools in your shed" value={summary?.myListings} icon={<LayoutGrid />} href="/listings"
          foot={<ArrowUpRight size={18} className="faint" />} />
      </div>

      <div className="section">
        <div className="row gap-12 row-wrap">
          <label className="search">
            <Search />
            <input className="input" placeholder="Search tools, descriptions or neighbours" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search tools" />
          </label>
          <button className={`chip ${availableOnly ? "is-active" : ""}`} style={{ height: 54, padding: "0 20px" }} onClick={() => setAvailableOnly((v) => !v)}>
            {availableOnly && <motion.span layoutId="avail-chip" className="chip-bg" />}
            <Hourglass /> <span>Available now</span>
          </button>
        </div>

        <div className="chips mt-16">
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
                {n !== undefined && <span className="faint" style={{ position: "relative", zIndex: 1, opacity: active ? 0.7 : 1 }}>{n}</span>}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-24">
        {tools === undefined || tools === null ? (
          <SkeletonGrid />
        ) : tools.length === 0 ? (
          <Empty
            icon={<Boxes />}
            title="No tools on the board yet"
            body="When neighbours list something it shows up here. Why not start by lending one of yours?"
            action={<Link href="/listings?new=1" className="btn btn-primary">Lend a tool</Link>}
          />
        ) : filtered.length === 0 ? (
          <Empty
            icon={<SearchX />}
            title="Nothing matches"
            body="Try a different search or category."
            action={<button className="btn btn-ghost" onClick={() => { setQuery(""); setCategory("all"); setAvailableOnly(false); }}>Clear filters</button>}
          />
        ) : (
          <AnimatePresence mode="wait">
            <motion.div key={gridKey} className="grid-tools" variants={listVariants} initial="hidden" animate="show" exit="exit">
              {filtered.map((t) => (
                <ToolCard
                  key={t._id}
                  tool={t}
                  owner={{ name: t.ownerName, trusted: t.ownerTrusted, isMine: t.isMine }}
                  footer={
                    t.isMine ? (
                      <Link href="/listings" className="btn btn-quiet btn-sm">Manage</Link>
                    ) : (
                      <button className="btn btn-primary btn-sm" onClick={() => setTarget({ _id: t._id, name: t.name, category: t.category, ownerName: t.ownerName, ownerTrusted: t.ownerTrusted, onLoan: t.onLoan })}>
                        Request
                      </button>
                    )
                  }
                />
              ))}
            </motion.div>
          </AnimatePresence>
        )}
      </div>

      <RequestSheet tool={target} onClose={() => setTarget(null)} />
    </>
  );
}
