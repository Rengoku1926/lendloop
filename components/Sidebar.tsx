"use client";

import { UserButton, useUser } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import { ChevronsUpDown, Compass, Inbox, Lock, Package, Plus, ShieldCheck, Warehouse } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { api } from "@/convex/_generated/api";
import { Brand } from "./Brand";
import { LendToolButton } from "./LendTool";

function useNavItems() {
  const summary = useQuery(api.dashboard.summary);
  const items = [
    { href: "/board", label: "Explore", short: "Explore", Icon: Compass },
    { href: "/listings", label: "My listings", short: "Listings", Icon: Warehouse, count: summary?.myListings, quiet: true },
    { href: "/requests", label: "My requests", short: "Requests", Icon: Package, count: summary?.myPending },
    { href: "/incoming", label: "Incoming requests", short: "Incoming", Icon: Inbox, count: summary?.waitingOnMe },
    // Cosmetic only: admin queries enforce the role on the server.
    ...(summary?.role === "admin" ? [{ href: "/admin", label: "Admin", short: "Admin", Icon: ShieldCheck }] : []),
    { href: "/privacy", label: "Privacy & data", short: "Privacy", Icon: Lock },
  ];
  return { items, summary };
}

const spring = { type: "spring", stiffness: 420, damping: 36 } as const;

export function Sidebar() {
  const pathname = usePathname();
  const { user } = useUser();
  const { items, summary } = useNavItems();
  const userCard = useRef<HTMLDivElement>(null);
  const openAccountMenu = (target: EventTarget | null) => {
    const trigger = userCard.current?.querySelector<HTMLElement>(".cl-userButtonTrigger, button");
    // Clicks on the avatar already reach Clerk; forward everything else to it.
    if (trigger && !(target instanceof Node && trigger.contains(target))) trigger.click();
  };
  const role = summary?.role === "admin" ? "Admin" : summary?.trusted ? "Trusted lender" : "Neighbour";

  return (
    <motion.aside
      className="sidebar glass"
      initial={{ opacity: 0, x: -16 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="side-brand"><Brand href="/board" /></div>

      <div className="side-label">Menu</div>
      <nav className="side-nav">
        {items.map(({ href, label, Icon, count, quiet }) => {
          const active = pathname.startsWith(href);
          return (
            <Link key={href} href={href} className={`side-link ${active ? "is-active" : ""}`} aria-current={active ? "page" : undefined}>
              {active && <motion.span layoutId="side-pill" className="side-bg" transition={spring} />}
              <Icon />
              <span className="side-text">{label}</span>
              {!!count && <span className={`count ${quiet ? "quiet" : ""}`}>{count}</span>}
            </Link>
          );
        })}
      </nav>

      <div className="side-promo">
        <div className="side-promo-title">Got something gathering dust?</div>
        <p>List it in under a minute. You approve every loan.</p>
        <LendToolButton className="btn btn-accent btn-sm"><Plus /> Lend a tool</LendToolButton>
      </div>

      {/* The whole card opens Clerk's account menu, not just the avatar. */}
      <div
        ref={userCard}
        className="side-user"
        role="button"
        tabIndex={0}
        aria-label="Open account menu"
        onClick={(e) => openAccountMenu(e.target)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            openAccountMenu(null);
          }
        }}
      >
        <UserButton appearance={{ elements: { avatarBox: { width: 38, height: 38 } } }} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div className="side-user-name">{user?.fullName ?? user?.firstName ?? "You"}</div>
          <div className="side-user-role">
            {summary?.trusted && <ShieldCheck />}
            {role}
          </div>
        </div>
        <ChevronsUpDown className="side-user-chevron" />
      </div>
    </motion.aside>
  );
}

/** Bottom tab bar for narrow screens, where the sidebar is hidden. */
export function TabBar() {
  const pathname = usePathname();
  const { items } = useNavItems();
  return (
    <nav className="tabbar glass" aria-label="Main">
      {items.map(({ href, short, Icon, count, quiet }) => {
        const active = pathname.startsWith(href);
        return (
          <Link key={href} href={href} className={`tabbar-link ${active ? "is-active" : ""}`} aria-current={active ? "page" : undefined}>
            {active && <motion.span layoutId="tabbar-pill" className="tabbar-bg" transition={spring} />}
            <span className="tabbar-icon">
              <Icon />
              {!!count && !quiet && <span className="tabbar-dot" />}
            </span>
            <span className="tabbar-text">{short}</span>
          </Link>
        );
      })}
    </nav>
  );
}
