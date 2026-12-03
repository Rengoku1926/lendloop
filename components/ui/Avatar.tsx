const PALETTES = [
  ["#0d0e10", "#3b3e46"],
  ["#5b7cf7", "#8aa4ff"],
  ["#e7783c", "#f6a774"],
  ["#2f9e6b", "#6dc79a"],
  ["#a55bd6", "#c99af0"],
  ["#d9a514", "#f0c94f"],
  ["#d6456c", "#f08aa5"],
];

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?";
}

/** Deterministic gradient avatar from a display name (no images, no emails). */
export function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  const [a, b] = PALETTES[hash(name) % PALETTES.length];
  return (
    <span
      className={`avatar ${size === "sm" ? "avatar-sm" : size === "lg" ? "avatar-lg" : ""}`}
      style={{ background: `linear-gradient(145deg, ${a}, ${b})` }}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}
