"use client";

import { ArrowDown, BellRing, CalendarCheck, Check, PackagePlus, Repeat2, ShieldCheck } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState, type ReactNode } from "react";
import type { Id } from "@/convex/_generated/dataModel";
import { CATEGORIES, type Category } from "@/convex/lib/validators";
import { CATEGORY_META } from "@/lib/categories";
import { ToolGlyph } from "./ui/ToolGlyph";
import { itemVariants, listVariants } from "./ui/States";

type PublicTool = { _id: Id<"tools">; name: string; category: Category };

const ease = [0.22, 1, 0.36, 1] as const;

function Floating({ children, delay = 0, style }: { children: ReactNode; delay?: number; style: React.CSSProperties }) {
  return (
    <motion.div
      className="float-card glass"
      style={style}
      initial={{ opacity: 0, y: 30, scale: 0.94 }}
      animate={{ opacity: 1, y: [0, -10, 0], scale: 1 }}
      transition={{
        opacity: { duration: 0.6, delay, ease },
        scale: { duration: 0.6, delay, ease },
        y: { duration: 6, delay: delay + 0.6, repeat: Infinity, ease: "easeInOut" },
      }}
    >
      {children}
    </motion.div>
  );
}

export function Landing({
  tools,
  brand,
  navActions,
  primaryCta,
}: {
  tools: PublicTool[];
  brand: ReactNode;
  navActions: ReactNode;
  primaryCta: ReactNode;
}) {
  const [category, setCategory] = useState<Category | "all">("all");
  const present = useMemo(() => CATEGORIES.filter((c) => tools.some((t) => t.category === c)), [tools]);
  const shown = category === "all" ? tools : tools.filter((t) => t.category === category);
  const sample = tools[0];

  return (
    <>
      <div className="nav-wrap">
        <div className="container">
          <motion.nav className="nav glass" initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease }}>
            {brand}
            <div className="spacer" />
            <div className="nav-actions">{navActions}</div>
          </motion.nav>
        </div>
      </div>

      <main className="container page">
        <motion.section className="hero glass" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease }}>
          <div className="stack">
            <span className="badge badge-lime pulse" style={{ alignSelf: "flex-start" }}>
              <span className="dot" /> A tool library for your street
            </span>
            <h1>
              Borrow what you <em>need.</em>
              <br />
              Lend what you <em>don&apos;t.</em>
            </h1>
            <p className="lead">
              The drill you use twice a year is the one your neighbour needs today. List it, lend it, get it back on time,
              with reminders handled for you.
            </p>
            <div className="row gap-12 mt-40 row-wrap">
              {primaryCta}
              <a
                href="#available"
                className="btn btn-ghost btn-lg"
                onClick={(e) => {
                  const target = document.getElementById("available");
                  if (!target) return;
                  e.preventDefault();
                  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
                  target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
                  history.replaceState(null, "", "#available");
                }}
              >
                See what&apos;s available <ArrowDown />
              </a>
            </div>
            <div className="hero-strip">
              <div>
                <div className="k num">{tools.length}</div>
                <div className="l">tools ready to borrow</div>
              </div>
              <div>
                <div className="k num">{present.length || CATEGORIES.length}</div>
                <div className="l">categories</div>
              </div>
              <div>
                <div className="k">Free</div>
                <div className="l">always, between neighbours</div>
              </div>
            </div>
          </div>

          <div className="hero-art" aria-hidden>
            <Floating delay={0.15} style={{ top: 24, left: 20 }}>
              <div className="row gap-12">
                <ToolGlyph category={sample?.category ?? "power-tools"} />
                <div>
                  <div className="h3">{sample?.name ?? "Cordless drill"}</div>
                  <div className="small muted">{CATEGORY_META[sample?.category ?? "power-tools"].label}</div>
                </div>
              </div>
              <div className="row">
                <span className="badge badge-mint"><span className="dot" /> Available</span>
                <span className="badge badge-outline"><ShieldCheck /> Trusted lender</span>
              </div>
            </Floating>
            <Floating delay={0.35} style={{ top: 178, right: 0 }}>
              <div className="row gap-12">
                <span className="glyph glyph-sm" style={{ background: "var(--lime)" }}><Check strokeWidth={2.4} /></span>
                <div>
                  <div className="h3" style={{ fontSize: 15 }}>Request approved</div>
                  <div className="small muted">Pick up Saturday · 3 days</div>
                </div>
              </div>
            </Floating>
            <Floating delay={0.55} style={{ top: 292, left: 60, background: "var(--glass-dark)", color: "#fff", borderColor: "rgba(255,255,255,.08)" }}>
              <div className="row gap-12">
                <span className="glyph glyph-sm" style={{ background: "rgba(255,255,255,.1)", color: "var(--lime)", boxShadow: "none" }}><BellRing /></span>
                <div>
                  <div className="h3" style={{ fontSize: 15 }}>Friendly reminder sent</div>
                  <div className="small" style={{ color: "rgba(255,255,255,.6)" }}>Due back tomorrow</div>
                </div>
              </div>
            </Floating>
          </div>
        </motion.section>

        <section id="available" className="section" style={{ scrollMarginTop: 110 }}>
          <div className="section-head">
            <div>
              <div className="eyebrow">Live inventory</div>
              <h2 className="display" style={{ fontSize: 36 }}>Available right <em>now</em></h2>
            </div>
            {present.length > 1 && (
              <div className="chips">
                {(["all", ...present] as const).map((c) => {
                  const active = c === category;
                  const Icon = c === "all" ? Repeat2 : CATEGORY_META[c].Icon;
                  return (
                    <button key={c} className={`chip ${active ? "is-active" : ""}`} onClick={() => setCategory(c)}>
                      {active && <motion.span layoutId="landing-chip" className="chip-bg" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
                      <Icon />
                      <span>{c === "all" ? "All" : CATEGORY_META[c].label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {tools.length === 0 ? (
            <div className="empty glass">
              <div className="empty-icon"><PackagePlus /></div>
              <h3>The shelf is empty — for now</h3>
              <p>Be the first on your street to lend something. It takes under a minute.</p>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div key={category} className="grid-tools" variants={listVariants} initial="hidden" whileInView="show" viewport={{ once: true, margin: "-60px" }} exit="exit">
                {shown.map((t) => (
                  <motion.div key={t._id} variants={itemVariants} className="glass card lift row gap-16">
                    <ToolGlyph category={t.category} />
                    <div style={{ minWidth: 0 }}>
                      <div className="h3" style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{t.name}</div>
                      <div className="small muted">{CATEGORY_META[t.category].label}</div>
                    </div>
                    <span className="badge badge-mint" style={{ marginLeft: "auto" }}><span className="dot" /> Free</span>
                  </motion.div>
                ))}
              </motion.div>
            </AnimatePresence>
          )}
        </section>

        <section className="section">
          <div className="grid-stats" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
            {[
              { Icon: PackagePlus, title: "List it", body: "Add a tool with a category and its condition. Your email stays private." },
              { Icon: CalendarCheck, title: "Request it", body: "Pick dates. The lender approves or declines, and you're notified either way." },
              { Icon: BellRing, title: "Bring it back", body: "Due dates are tracked and a polite reminder goes out if a loan runs late." },
            ].map(({ Icon, title, body }, i) => (
              <motion.div
                key={title}
                className={`stat ${i === 1 ? "dark" : "glass"}`}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: i * 0.08, ease }}
              >
                <div className="stat-top">
                  <span className="stat-icon"><Icon /></span>
                  <span className="faint small num">0{i + 1}</span>
                </div>
                <div style={{ marginTop: "auto" }}>
                  <div className="h2">{title}</div>
                  <div className="stat-label" style={{ marginTop: 6 }}>{body}</div>
                </div>
              </motion.div>
            ))}
          </div>
        </section>

        <footer className="footer">
          <span>© LendLoop — a neighbourhood tool library</span>
          <span>Built with Next.js, Clerk, Convex &amp; n8n</span>
        </footer>
      </main>
    </>
  );
}
