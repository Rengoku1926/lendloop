import type { Category } from "@/convex/lib/validators";
import { CATEGORY_META } from "@/lib/categories";

export function ToolGlyph({ category, size = "md" }: { category: Category; size?: "sm" | "md" | "lg" }) {
  const { Icon, gradient } = CATEGORY_META[category];
  return (
    <span className={`glyph ${size === "sm" ? "glyph-sm" : size === "lg" ? "glyph-lg" : ""}`} style={{ background: gradient }}>
      <Icon strokeWidth={1.8} />
    </span>
  );
}
