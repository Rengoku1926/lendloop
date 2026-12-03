"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Renders a long list in pages: the first `step` items, then `step` more each time
 * the sentinel scrolls into view (with a 400px head start). Resets when `resetKey`
 * changes, e.g. on a new filter. The full list stays in memory; only rendering is lazy.
 */
export function useLazyList<T>(items: readonly T[], step = 12, resetKey?: unknown) {
  const [count, setCount] = useState(step);
  const sentinel = useRef<HTMLDivElement>(null);

  useEffect(() => setCount(step), [resetKey, step]);

  const hasMore = count < items.length;
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasMore) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setCount((c) => c + step);
      },
      { rootMargin: "400px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, step, count]);

  return {
    visible: items.slice(0, count),
    hasMore,
    remaining: Math.max(0, items.length - count),
    more: () => setCount((c) => c + step),
    sentinel,
  };
}

export function LoadMore({ lazy }: { lazy: { hasMore: boolean; remaining: number; more: () => void; sentinel: React.RefObject<HTMLDivElement | null> } }) {
  if (!lazy.hasMore) return null;
  return (
    <div ref={lazy.sentinel} className="load-more">
      <span className="load-more-dots" aria-hidden><i /><i /><i /></span>
      <button className="btn btn-quiet btn-sm" onClick={lazy.more}>Show {Math.min(lazy.remaining, 12)} more</button>
    </div>
  );
}
