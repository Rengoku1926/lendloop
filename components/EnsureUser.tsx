"use client";

import { useConvexAuth, useMutation } from "convex/react";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "@/convex/_generated/api";

/** Upserts the Convex user row for this Clerk session before rendering the app. */
export function EnsureUser({ children }: { children: ReactNode }) {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const store = useMutation(api.users.store);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    store()
      .then(() => !cancelled && setReady(true))
      .catch(() => !cancelled && setError("Couldn't load your account. Try refreshing."));
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, store]);

  if (error) return <main className="error">{error}</main>;
  if (isLoading || !ready) return <main className="muted">Loading…</main>;
  return <>{children}</>;
}
