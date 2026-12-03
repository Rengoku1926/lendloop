"use client";

import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { CATEGORIES, type Category } from "@/convex/lib/validators";
import { categoryLabel, errorMessage, isoToday } from "@/lib/format";

export default function BoardPage() {
  const [category, setCategory] = useState<Category | "">("");
  const tools = useQuery(api.tools.list, category ? { category } : {});

  return (
    <main>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1>Board</h1>
        <label style={{ flexDirection: "row", alignItems: "center" }}>
          Category
          <select value={category} onChange={(e) => setCategory(e.target.value as Category | "")}>
            <option value="">All</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {categoryLabel(c)}
              </option>
            ))}
          </select>
        </label>
      </div>

      {tools === undefined || tools === null ? (
        <p className="muted">Loading…</p>
      ) : tools.length === 0 ? (
        <p className="muted">No tools in this category yet.</p>
      ) : (
        <div className="grid" style={{ marginTop: 16 }}>
          {tools.map((t) => (
            <div className="card" key={t._id}>
              <div className="row">
                <h3>{t.name}</h3>
                <span className={`pill ${t.onLoan ? "warn" : "ok"}`}>{t.onLoan ? "On loan" : "Available"}</span>
              </div>
              <div className="row">
                <span className="pill">{categoryLabel(t.category)}</span>
                <span className="pill">{t.condition}</span>
              </div>
              {t.description && <div className="muted">{t.description}</div>}
              <div className="row muted" style={{ fontSize: "0.85rem" }}>
                Lent by {t.isMine ? "you" : t.ownerName}
                {t.ownerTrusted && <span className="pill trusted">Trusted Lender</span>}
              </div>
              {!t.isMine && <RequestForm toolId={t._id} />}
            </div>
          ))}
        </div>
      )}
    </main>
  );
}

function RequestForm({ toolId }: { toolId: Id<"tools"> }) {
  const request = useMutation(api.loans.request);
  const [open, setOpen] = useState(false);
  const [startDate, setStart] = useState(isoToday());
  const [endDate, setEnd] = useState(isoToday());
  const [status, setStatus] = useState<{ error?: string; ok?: boolean }>({});

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} style={{ alignSelf: "flex-start" }}>
        Request to borrow
      </button>
    );
  }
  if (status.ok) return <div className="muted">Request sent. Track it under My requests.</div>;

  return (
    <form
      className="row"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await request({ toolId, startDate, endDate });
          setStatus({ ok: true });
        } catch (err) {
          setStatus({ error: errorMessage(err) });
        }
      }}
    >
      <input type="date" required min={isoToday()} value={startDate} onChange={(e) => setStart(e.target.value)} />
      <input type="date" required min={startDate} value={endDate} onChange={(e) => setEnd(e.target.value)} />
      <button className="primary">Send</button>
      <button type="button" onClick={() => setOpen(false)}>
        Cancel
      </button>
      {status.error && <div className="error">{status.error}</div>}
    </form>
  );
}
