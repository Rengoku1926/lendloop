"use client";

import { ShieldCheck } from "lucide-react";
import { motion } from "motion/react";
import type { ReactNode } from "react";
import type { Category, Condition } from "@/convex/lib/validators";
import { CATEGORY_META, CONDITION_META } from "@/lib/categories";
import { Avatar } from "./ui/Avatar";
import { itemVariants } from "./ui/States";
import { ToolGlyph } from "./ui/ToolGlyph";

export type ToolCardData = {
  name: string;
  category: Category;
  condition: Condition;
  description: string;
  onLoan: boolean;
};

export function AvailabilityBadge({ onLoan }: { onLoan: boolean }) {
  return onLoan ? (
    <span className="badge badge-amber"><span className="dot" /> On loan</span>
  ) : (
    <span className="badge badge-mint pulse"><span className="dot" /> Available</span>
  );
}

export function ToolCard({
  tool,
  owner,
  aside,
  footer,
}: {
  tool: ToolCardData;
  owner?: { name: string; trusted: boolean; isMine?: boolean };
  aside?: ReactNode;
  footer: ReactNode;
}) {
  return (
    <motion.article variants={itemVariants} className="tool-card glass lift">
      <div className="head">
        <ToolGlyph category={tool.category} />
        {aside ?? <AvailabilityBadge onLoan={tool.onLoan} />}
      </div>
      <div className="stack gap-6">
        <h3 className="title">{tool.name}</h3>
        <div className="row gap-6 row-wrap">
          <span className="badge">{CATEGORY_META[tool.category].label}</span>
          <span className={`badge ${CONDITION_META[tool.condition].tone}`}>{CONDITION_META[tool.condition].label}</span>
        </div>
      </div>
      <p className="desc clamp-2">{tool.description || <span className="faint">No description yet.</span>}</p>
      <div className="foot">
        {owner ? (
          <div className="person">
            <Avatar name={owner.name} />
            <div style={{ minWidth: 0 }}>
              <div className="name">{owner.isMine ? "You" : owner.name}</div>
              <div className="role row gap-4">
                {owner.trusted ? (
                  <>
                    <ShieldCheck size={13} color="var(--mint)" /> Trusted lender
                  </>
                ) : (
                  "Neighbour"
                )}
              </div>
            </div>
          </div>
        ) : (
          <span />
        )}
        {footer}
      </div>
    </motion.article>
  );
}
