"use client";

import { useQuery } from "convex/react";
import { Plus, Repeat2, Search, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api } from "@/convex/_generated/api";
import { greeting } from "@/lib/format";
import { LendToolButton } from "./LendTool";

const dateFmt = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" });

/**
 * Sticky top bar: greeting, a search box that filters the board through `?q=`, and the primary action.
 * Time-dependent text renders after mount so server and client markup match.
 */
export function Topbar() {
  const summary = useQuery(api.dashboard.summary);
  const pathname = usePathname();
  const router = useRouter();
  const params = useSearchParams();
  const onBoard = pathname.startsWith("/board");
  const urlQuery = onBoard ? params.get("q") ?? "" : "";

  const [text, setText] = useState(urlQuery);
  const [now, setNow] = useState<Date | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => setNow(new Date()), []);
  // Leaving the board clears the box; arriving with ?q= fills it.
  useEffect(() => setText(urlQuery), [urlQuery]);

  // On the board, typing updates the URL once the user pauses.
  useEffect(() => {
    if (!onBoard || text === urlQuery) return;
    const t = setTimeout(() => {
      const q = text.trim();
      router.replace(q ? `/board?q=${encodeURIComponent(q)}` : "/board", { scroll: false });
    }, 220);
    return () => clearTimeout(t);
  }, [text, onBoard, urlQuery, router]);

  // ⌘K / Ctrl+K focuses search from anywhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="topbar-wrap">
    <header className="topbar glass">
      <Link href="/board" className="topbar-mark brand-mark" aria-label="LendLoop home">
        <Repeat2 strokeWidth={2.4} />
      </Link>
      <div className="topbar-hello">
        <div className="tiny faint">{now ? dateFmt.format(now) : " "}</div>
        <div className="topbar-greet">
          {now ? greeting(now) : "Hello"}
          {summary?.firstName ? `, ${summary.firstName}` : ""}
        </div>
      </div>

      <form
        className="search topbar-search"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          const q = text.trim();
          router.push(q ? `/board?q=${encodeURIComponent(q)}` : "/board");
        }}
      >
        <Search />
        <input
          ref={input}
          className="input"
          placeholder="Search tools"
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-label="Search tools"
        />
        {text ? (
          <button type="button" className="kbd kbd-btn" onClick={() => setText("")} aria-label="Clear search"><X size={13} /></button>
        ) : (
          <span className="kbd">⌘K</span>
        )}
      </form>

      <LendToolButton className="btn btn-primary btn-sm topbar-cta">
        <Plus /> <span className="btn-label">Lend a tool</span>
      </LendToolButton>
    </header>
    </div>
  );
}
