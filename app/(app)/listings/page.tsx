"use client";

import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { ToolForm } from "@/components/ToolForm";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { categoryLabel, errorMessage } from "@/lib/format";

export default function ListingsPage() {
  const tools = useQuery(api.tools.mine);
  const create = useMutation(api.tools.create);
  const update = useMutation(api.tools.update);
  const remove = useMutation(api.tools.remove);
  const [editing, setEditing] = useState<Id<"tools"> | null>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <main>
      <h1>My listings</h1>
      <h2>List a tool</h2>
      <ToolForm submitLabel="List tool" onSubmit={(input) => create(input)} />

      <h2>Your tools</h2>
      {error && <div className="error">{error}</div>}
      {tools === undefined || tools === null ? (
        <p className="muted">Loading…</p>
      ) : tools.length === 0 ? (
        <p className="muted">You haven&apos;t listed anything yet.</p>
      ) : (
        <div className="list">
          {tools.map((t) =>
            editing === t._id ? (
              <ToolForm
                key={t._id}
                initial={{ name: t.name, category: t.category, condition: t.condition, description: t.description }}
                submitLabel="Save"
                onCancel={() => setEditing(null)}
                onSubmit={async (input) => {
                  await update({ toolId: t._id, ...input });
                  setEditing(null);
                }}
              />
            ) : (
              <div className="card" key={t._id}>
                <div className="row">
                  <h3>{t.name}</h3>
                  <span className={`pill ${t.onLoan ? "warn" : "ok"}`}>{t.onLoan ? "On loan" : "Available"}</span>
                  {t.pendingRequests > 0 && <span className="pill">{t.pendingRequests} pending</span>}
                </div>
                <div className="muted">
                  {categoryLabel(t.category)} · {t.condition}
                  {t.description && ` · ${t.description}`}
                </div>
                <div className="row">
                  <button onClick={() => setEditing(t._id)}>Edit</button>
                  <button
                    className="danger"
                    onClick={async () => {
                      if (!confirm(`Remove "${t.name}"? Pending requests will be declined.`)) return;
                      setError(null);
                      try {
                        await remove({ toolId: t._id });
                      } catch (err) {
                        setError(errorMessage(err));
                      }
                    }}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ),
          )}
        </div>
      )}
    </main>
  );
}
