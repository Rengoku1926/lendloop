import { EnsureUser } from "@/components/EnsureUser";
import { Nav } from "@/components/Nav";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Nav />
      <EnsureUser>
        <main className="container page">{children}</main>
      </EnsureUser>
    </>
  );
}
