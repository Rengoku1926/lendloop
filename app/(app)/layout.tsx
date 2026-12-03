import { Suspense } from "react";
import { EnsureUser } from "@/components/EnsureUser";
import { LendToolProvider } from "@/components/LendTool";
import { Sidebar, TabBar } from "@/components/Sidebar";
import { Topbar } from "@/components/Topbar";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <LendToolProvider>
    <div className="shell">
      <Sidebar />
      <div className="main">
        <Suspense fallback={<div className="topbar-wrap"><div className="topbar glass" /></div>}>
          <Topbar />
        </Suspense>
        <EnsureUser>
          <main>{children}</main>
        </EnsureUser>
      </div>
      <TabBar />
    </div>
    </LendToolProvider>
  );
}
