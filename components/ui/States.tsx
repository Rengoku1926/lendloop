"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";

export function PageHead({ eyebrow, title, sub, actions }: { eyebrow?: ReactNode; title: ReactNode; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <motion.header
      className="page-head"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
    >
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1 className="display">{title}</h1>
        {sub && <p className="sub">{sub}</p>}
      </div>
      {actions && <div className="row gap-8">{actions}</div>}
    </motion.header>
  );
}

export function Empty({ icon, title, body, action }: { icon: ReactNode; title: string; body: ReactNode; action?: ReactNode }) {
  return (
    <motion.div className="empty glass" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
      <div className="empty-icon">{icon}</div>
      <h3>{title}</h3>
      <p>{body}</p>
      {action && <div className="mt-8">{action}</div>}
    </motion.div>
  );
}

export function SkeletonGrid({ count = 6, height = 236 }: { count?: number; height?: number }) {
  return (
    <div className="grid-tools">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="skeleton" style={{ height, animationDelay: `${i * 80}ms` }} />
      ))}
    </div>
  );
}

export function SkeletonList({ count = 3 }: { count?: number }) {
  return (
    <div className="stack gap-12">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="skeleton" style={{ height: 118 }} />
      ))}
    </div>
  );
}

/** Staggered fade-up for lists and grids. */
export const listVariants = {
  hidden: { opacity: 1 },
  show: { opacity: 1, transition: { staggerChildren: 0.045 } },
  exit: { opacity: 0, y: 6, transition: { duration: 0.16, ease: [0.4, 0, 1, 1] as const } },
};
export const itemVariants = {
  hidden: { opacity: 0, y: 16, scale: 0.98 },
  show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] as const } },
};
