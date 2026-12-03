"use client";

import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import { errorMessage, timeAgo } from "@/lib/format";

/** Every query here calls requireAdmin on the server; this page is just a view. */
export default function AdminPage() {
  const me = useQuery(api.users.me);
  if (me === undefined) return <main className="muted">Loading…</main>;
  if (me?.role !== "admin") return <main>Admins only.</main>;
  return <AdminDashboard />;
}

function AdminDashboard() {
  const users = useQuery(api.admin.users);
  const loans = useQuery(api.loans.all);
  const failures = useQuery(api.admin.recentFailures);
  const tools = useQuery(api.tools.list, {});
  const setTrusted = useMutation(api.admin.setTrustedLender);
  const removeTool = useMutation(api.tools.remove);
  const [error, setError] = useState<string | null>(null);
  const run = (p: Promise<unknown>) => {
    setError(null);
    p.catch((e) => setError(errorMessage(e)));
  };

  return (
    <main>
      <h1>Admin</h1>
      {error && <div className="error">{error}</div>}

      <h2>Automation failures</h2>
      {failures?.length ? (
        <table>
          <thead>
            <tr><th>When</th><th>Kind</th><th>Attempts</th><th>Detail</th></tr>
          </thead>
          <tbody>
            {failures.map((f) => (
              <tr key={f._id}>
                <td>{timeAgo(f.at)}</td>
                <td>{f.kind}</td>
                <td>{f.attempts}</td>
                <td>{f.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="muted">No failures recorded.</p>
      )}

      <h2>Lenders</h2>
      <table>
        <thead>
          <tr><th>Name</th><th>Role</th><th>Listings</th><th>Trusted Lender</th></tr>
        </thead>
        <tbody>
          {users?.map((u) => (
            <tr key={u._id}>
              <td>{u.name}</td>
              <td>{u.role}</td>
              <td>{u.listings}</td>
              <td>
                <input
                  type="checkbox"
                  checked={u.trustedLender}
                  onChange={(e) => run(setTrusted({ userId: u._id, trusted: e.target.checked }))}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Listings</h2>
      <table>
        <thead>
          <tr><th>Tool</th><th>Owner</th><th>Status</th><th /></tr>
        </thead>
        <tbody>
          {tools?.map((t) => (
            <tr key={t._id}>
              <td>{t.name}</td>
              <td>{t.ownerName}</td>
              <td>{t.onLoan ? "On loan" : "Available"}</td>
              <td>
                <button
                  className="danger"
                  onClick={() => confirm(`Remove "${t.name}"?`) && run(removeTool({ toolId: t._id }))}
                >
                  Remove
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>All loans</h2>
      <table>
        <thead>
          <tr><th>Tool</th><th>Borrower</th><th>Lender</th><th>Dates</th><th>Status</th><th>Last automation</th></tr>
        </thead>
        <tbody>
          {loans?.map((l) => (
            <tr key={l._id}>
              <td>{l.toolName}</td>
              <td>{l.borrowerName}</td>
              <td>{l.lenderName}</td>
              <td>{l.startDate} → {l.endDate}</td>
              <td>{l.overdue ? "overdue" : l.status}</td>
              <td>{l.activity[0] ? `${l.activity[0].kind} ${l.activity[0].status} ${timeAgo(l.activity[0].at)}` : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
