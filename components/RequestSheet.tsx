"use client";

import { useMutation } from "convex/react";
import { CalendarDays, Send, ShieldCheck } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { MAX_LOAN_DAYS, type Category } from "@/convex/lib/validators";
import { CATEGORY_META } from "@/lib/categories";
import { addDays, dayCount, errorMessage, isoToday, prettyRange } from "@/lib/format";
import { Avatar } from "./ui/Avatar";
import { Modal } from "./ui/Modal";
import { useToast } from "./ui/Toast";
import { ToolGlyph } from "./ui/ToolGlyph";

export type RequestTarget = {
  _id: Id<"tools">;
  name: string;
  category: Category;
  ownerName: string;
  ownerTrusted: boolean;
  onLoan: boolean;
};

function nextSaturday(from: string) {
  const d = new Date(`${from}T00:00:00Z`).getUTCDay();
  return addDays(from, (6 - d + 7) % 7);
}

export function RequestSheet({ tool, onClose }: { tool: RequestTarget | null; onClose: () => void }) {
  const request = useMutation(api.loans.request);
  const toast = useToast();
  const today = isoToday();
  const [start, setStart] = useState(today);
  const [end, setEnd] = useState(addDays(today, 1));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (tool) {
      setStart(today);
      setEnd(addDays(today, 1));
      setError(null);
    }
  }, [tool, today]);

  const sat = nextSaturday(today);
  const presets = [
    { label: "Today", s: today, e: today },
    { label: "Weekend", s: sat, e: addDays(sat, 1) },
    { label: "3 days", s: today, e: addDays(today, 2) },
    { label: "1 week", s: today, e: addDays(today, 6) },
  ];

  const valid = start >= today && end >= start;
  const days = valid ? dayCount(start, end) : 0;
  const tooLong = days > MAX_LOAN_DAYS;

  async function submit() {
    if (!tool) return;
    setBusy(true);
    setError(null);
    try {
      await request({ toolId: tool._id, startDate: start, endDate: end });
      toast.success(`Request sent to ${tool.ownerName.split(" ")[0]}`);
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={!!tool}
      onClose={onClose}
      title={tool ? `Borrow ${tool.name}` : ""}
      subtitle={tool ? CATEGORY_META[tool.category].label : undefined}
      icon={tool && <ToolGlyph category={tool.category} />}
    >
      {tool && (
        <div className="stack gap-16">
          <div className="tile row gap-12">
            <Avatar name={tool.ownerName} />
            <div>
              <div style={{ fontWeight: 500 }}>{tool.ownerName}</div>
              <div className="small muted row gap-4">
                {tool.ownerTrusted ? <><ShieldCheck size={14} color="var(--mint)" /> Trusted lender</> : "Will approve or decline your request"}
              </div>
            </div>
            {tool.onLoan && <span className="badge badge-amber" style={{ marginLeft: "auto" }}>On loan now</span>}
          </div>

          <div className="field">
            <span className="label">Quick pick</span>
            <div className="chips">
              {presets.map((p) => {
                const active = p.s === start && p.e === end;
                return (
                  <button key={p.label} className={`chip ${active ? "is-active" : ""}`} onClick={() => { setStart(p.s); setEnd(p.e); }}>
                    {active && <motion.span layoutId="preset-chip" className="chip-bg" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
                    <span>{p.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="row gap-12" style={{ alignItems: "stretch" }}>
            <label className="field" style={{ flex: 1 }}>
              <span className="label">From</span>
              <input className="input" type="date" min={today} value={start} onChange={(e) => { setStart(e.target.value); if (e.target.value > end) setEnd(e.target.value); }} />
            </label>
            <label className="field" style={{ flex: 1 }}>
              <span className="label">Until</span>
              <input className="input" type="date" min={start} value={end} onChange={(e) => setEnd(e.target.value)} />
            </label>
          </div>

          <motion.div layout className="tile row gap-12" style={{ background: tooLong ? "var(--rose-soft)" : "var(--lime-soft)", borderColor: "transparent" }}>
            <CalendarDays size={18} color={tooLong ? "var(--rose)" : "var(--lime-ink)"} />
            <div className="small" style={{ color: tooLong ? "var(--rose)" : "var(--lime-ink)" }}>
              {!valid ? "Pick a valid date range." : tooLong ? `That's ${days} days — loans are capped at ${MAX_LOAN_DAYS}.` : (
                <><strong>{days} {days === 1 ? "day" : "days"}</strong> · {prettyRange(start, end)}</>
              )}
            </div>
          </motion.div>

          {tool.onLoan && <p className="small muted" style={{ margin: 0 }}>It&apos;s out right now, but you can still request future dates that don&apos;t overlap.</p>}
          {error && <div className="small" style={{ color: "var(--rose)" }}>{error}</div>}
        </div>
      )}
      <div className="sheet-foot">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" disabled={!valid || tooLong || busy} onClick={submit}>
          <Send /> {busy ? "Sending…" : "Send request"}
        </button>
      </div>
    </Modal>
  );
}
