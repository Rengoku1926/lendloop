"use client";

import { useConvexAuth, useMutation } from "convex/react";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "@/convex/_generated/api";
import { SkeletonGrid } from "./ui/States";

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
      .catch(() => !cancelled && setError("We couldn't load your account. Try refreshing."));
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, store]);

  if (error) return <div className="container page"><div className="empty glass"><h3>Something went wrong</h3><p>{error}</p></div></div>;
  if (isLoading || !ready) {
    return (
      <div className="container page">
        <div className="skeleton" style={{ height: 110, maxWidth: 520, marginBottom: 28 }} />
        <SkeletonGrid />
      </div>
    );
  }
  return <>{children}</>;
}
