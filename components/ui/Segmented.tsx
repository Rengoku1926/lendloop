"use client";

import { motion } from "motion/react";
import { useId } from "react";

export function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; count?: number }[];
}) {
  const id = useId();
  return (
    <div className="segmented" role="tablist">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button key={o.value} role="tab" aria-selected={active} className={active ? "is-active" : ""} onClick={() => onChange(o.value)}>
            {active && <motion.span layoutId={`seg-${id}`} className="seg-bg" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
            <span>
              {o.label}
              {o.count !== undefined && <span className="count">{o.count}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
