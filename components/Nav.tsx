"use client";

import { UserButton } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { api } from "@/convex/_generated/api";

const LINKS = [
  { href: "/board", label: "Board" },
  { href: "/listings", label: "My listings" },
  { href: "/requests", label: "My requests" },
  { href: "/incoming", label: "Incoming" },
];

export function Nav() {
  const pathname = usePathname();
  const me = useQuery(api.users.me);
  // Showing the admin link is cosmetic; the admin queries themselves check the role.
  const links = me?.role === "admin" ? [...LINKS, { href: "/admin", label: "Admin" }] : LINKS;

  return (
    <nav className="nav">
      <Link href="/" className="brand">
        LendLoop
      </Link>
      {links.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          className="link"
          aria-current={pathname.startsWith(l.href) ? "page" : undefined}
        >
          {l.label}
        </Link>
      ))}
      <UserButton />
    </nav>
  );
}
