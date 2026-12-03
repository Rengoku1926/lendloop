import {
  CookingPot,
  Drill,
  Hammer,
  Package,
  Shovel,
  SprayCan,
  Tent,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import type { Category, Condition } from "@/convex/lib/validators";

type Meta = { label: string; Icon: LucideIcon; gradient: string };

// Soft two-stop gradients keep each category recognisable at a glance.
export const CATEGORY_META: Record<Category, Meta> = {
  "power-tools": { label: "Power tools", Icon: Drill, gradient: "linear-gradient(145deg,#ffe3cf,#ffc59e)" },
  "hand-tools": { label: "Hand tools", Icon: Hammer, gradient: "linear-gradient(145deg,#e6ecff,#c6d3ff)" },
  garden: { label: "Garden", Icon: Shovel, gradient: "linear-gradient(145deg,#ecfbc4,#d2f078)" },
  ladders: { label: "Ladders", Icon: TrendingUp, gradient: "linear-gradient(145deg,#fff1c7,#ffe08a)" },
  cleaning: { label: "Cleaning", Icon: SprayCan, gradient: "linear-gradient(145deg,#dcf6f3,#aee9e1)" },
  camping: { label: "Camping", Icon: Tent, gradient: "linear-gradient(145deg,#e3f3df,#bfe3b4)" },
  kitchen: { label: "Kitchen", Icon: CookingPot, gradient: "linear-gradient(145deg,#ffe4ec,#ffc3d3)" },
  other: { label: "Other", Icon: Package, gradient: "linear-gradient(145deg,#eeeef1,#d9dae0)" },
};

export const CONDITION_META: Record<Condition, { label: string; tone: string; hint: string }> = {
  new: { label: "Like new", tone: "badge-lime", hint: "Barely used" },
  good: { label: "Good", tone: "badge-mint", hint: "Works perfectly" },
  fair: { label: "Fair", tone: "badge-sky", hint: "Some wear" },
  worn: { label: "Well loved", tone: "badge-amber", hint: "Works, shows age" },
};
