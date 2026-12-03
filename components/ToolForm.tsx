"use client";

import { useAction, useQuery } from "convex/react";
import { Sparkles } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState, type FormEvent } from "react";
import { api } from "@/convex/_generated/api";
import { CATEGORIES, CONDITIONS, type Category, type Condition } from "@/convex/lib/validators";
import { CATEGORY_META, CONDITION_META } from "@/lib/categories";
import { errorMessage } from "@/lib/format";
import { ToolGlyph } from "./ui/ToolGlyph";

export type ToolInput = { name: string; category: Category; condition: Condition; description: string };

export const EMPTY_TOOL: ToolInput = { name: "", category: "power-tools", condition: "good", description: "" };

export function ToolForm({
  initial = EMPTY_TOOL,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: ToolInput;
  submitLabel: string;
  onSubmit: (input: ToolInput) => Promise<unknown>;
  onCancel: () => void;
}) {
  const [form, setForm] = useState<ToolInput>(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const draft = useAction(api.ai.draftListing);
  // Only offered when the deployment has an Anthropic key.
  const aiEnabled = useQuery(api.ai.enabled) === true;
  const [ai, setAi] = useState<{ state: "idle" | "working" | "done" | "error"; message?: string }>({ state: "idle" });

  async function draftWithAi() {
    setAi({ state: "working" });
    try {
      // Whatever the owner already typed in the description is sent as their notes.
      const res = await draft({ name: form.name, notes: form.description });
      if (!res.ok) return setAi({ state: "error", message: res.reason });
      setForm((f) => ({ ...f, ...res.draft }));
      setAi({ state: "done", message: "Drafted. Check it reads right before you save." });
    } catch {
      setAi({ state: "error", message: "The AI helper is unavailable right now." });
    }
  }

  async function handle(e: FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return setError("Give your tool a name.");
    setBusy(true);
    setError(null);
    try {
      await onSubmit({ ...form, name: form.name.trim(), description: form.description.trim() });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="stack gap-24" onSubmit={handle}>
      <label className="field">
        <span className="label">What are you lending?</span>
        <div style={{ position: "relative" }}>
          <span style={{ position: "absolute", left: 8, top: 6 }}><ToolGlyph category={form.category} size="sm" /></span>
          <input
            className="input"
            style={{ paddingLeft: 60, fontSize: 17, height: 54 }}
            autoFocus
            required
            maxLength={80}
            placeholder="e.g. Cordless drill"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </div>
        {aiEnabled && (
        <div className="ai-strip">
          <button type="button" className="btn btn-sm ai-btn" onClick={draftWithAi} disabled={ai.state === "working" || form.name.trim().length < 2}>
            <Sparkles className={ai.state === "working" ? "spin" : ""} />
            {ai.state === "working" ? "Drafting…" : "Draft with AI"}
          </button>
          <AnimatePresence mode="wait">
            <motion.span
              key={ai.state + (ai.message ?? "")}
              className={`tiny ${ai.state === "error" ? "ai-error" : "faint"}`}
              initial={{ opacity: 0, x: -4 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
            >
              {ai.message ?? "Fills in category, condition and a description from the name. You review before saving."}
            </motion.span>
          </AnimatePresence>
        </div>
        )}
      </label>

      <div className="field">
        <span className="label">Category</span>
        <div className="option-grid">
          {CATEGORIES.map((c) => {
            const { Icon, label, gradient } = CATEGORY_META[c];
            return (
              <button type="button" key={c} className={`option ${form.category === c ? "is-active" : ""}`} onClick={() => setForm({ ...form, category: c })} aria-pressed={form.category === c}>
                <span className="glyph glyph-sm" style={{ background: gradient, ["--size" as string]: "32px", borderRadius: 10 }}><Icon /></span>
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="field">
        <span className="label">Condition</span>
        <div className="option-grid">
          {CONDITIONS.map((c) => (
            <button type="button" key={c} className={`option ${form.condition === c ? "is-active" : ""}`} onClick={() => setForm({ ...form, condition: c })} aria-pressed={form.condition === c}>
              <span>{CONDITION_META[c].label}</span>
              <span className="tiny faint" style={{ fontWeight: 400 }}>{CONDITION_META[c].hint}</span>
            </button>
          ))}
        </div>
      </div>

      <label className="field">
        <span className="row"><span className="label">Short description</span><span className="spacer" /><span className="hint num">{form.description.length}/500</span></span>
        <textarea
          className={`textarea ${ai.state === "done" ? "ai-filled" : ""}`}
          maxLength={500}
          placeholder="Anything a borrower should know — batteries included, pickup times, quirks…"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
      </label>

      {error && <div className="small" style={{ color: "var(--rose)", marginTop: -8 }}>{error}</div>}

      <div className="sheet-foot" style={{ marginTop: 0 }}>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
        <button className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : submitLabel}</button>
      </div>
    </form>
  );
}
