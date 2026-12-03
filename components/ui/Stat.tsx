"use client";

import { animate, motion, useMotionValue, useTransform } from "motion/react";
import Link from "next/link";
import { useEffect, type ReactNode } from "react";

function CountUp({ value }: { value: number }) {
  const mv = useMotionValue(0);
  const rounded = useTransform(mv, (v) => Math.round(v).toLocaleString());
  useEffect(() => {
    const controls = animate(mv, value, { duration: 0.9, ease: [0.22, 1, 0.36, 1] });
    return () => controls.stop();
  }, [mv, value]);
  return <motion.span>{rounded}</motion.span>;
}

export function Stat({
  label,
  value,
  icon,
  tone = "glass",
  href,
  foot,
}: {
  label: string;
  value: number | undefined;
  icon: ReactNode;
  tone?: "glass" | "dark" | "lime";
  href?: string;
  foot?: ReactNode;
}) {
  const body = (
    <div className={`stat ${tone === "glass" ? "glass" : tone}`}>
      <div className="stat-top">
        <span className="stat-icon">{icon}</span>
        {foot}
      </div>
      <div style={{ marginTop: "auto" }}>
        <div className="stat-value">{value === undefined ? "–" : <CountUp value={value} />}</div>
        <div className="stat-label">{label}</div>
      </div>
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}
