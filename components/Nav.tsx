"use client";

import { UserButton } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import { Plus } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { api } from "@/convex/_generated/api";
import { Brand } from "./Brand";

export function Nav() {
  const pathname = usePathname();
  const summary = useQuery(api.dashboard.summary);

  const tabs = [
    { href: "/board", label: "Explore" },
    { href: "/listings", label: "My shed" },
    { href: "/requests", label: "Borrowing", count: summary?.myPending },
    { href: "/incoming", label: "Requests", count: summary?.waitingOnMe },
    // Cosmetic only: admin queries enforce the role on the server.
    ...(summary?.role === "admin" ? [{ href: "/admin", label: "Admin" }] : []),
  ];

  return (
    <div className="nav-wrap">
      <div className="container">
        <motion.nav
          className="nav glass"
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          <Brand href="/board" />
          <div className="tabs">
            {tabs.map((t) => {
              const active = pathname.startsWith(t.href);
              return (
                <Link key={t.href} href={t.href} className={`tab ${active ? "is-active" : ""}`} aria-current={active ? "page" : undefined}>
                  {active && (
                    <motion.span layoutId="nav-pill" className="tab-bg" transition={{ type: "spring", stiffness: 420, damping: 36 }} />
                  )}
                  <span>
                    {t.label}
                    {!!t.count && <span className="count">{t.count}</span>}
                  </span>
                </Link>
              );
            })}
          </div>
          <div className="nav-actions">
            <Link href="/listings?new=1" className="btn btn-accent btn-sm">
              <Plus /> <span className="btn-label">Lend a tool</span>
            </Link>
            <UserButton appearance={{ elements: { avatarBox: { width: 38, height: 38 } } }} />
          </div>
        </motion.nav>
      </div>
    </div>
  );
}
