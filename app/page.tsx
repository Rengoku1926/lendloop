import { Show, SignInButton } from "@clerk/nextjs";
import { fetchQuery } from "convex/nextjs";
import Link from "next/link";
import { api } from "@/convex/_generated/api";
import { categoryLabel } from "@/lib/format";

// Always render with fresh availability.
export const dynamic = "force-dynamic";

export default async function PublicPage() {
  // Unauthenticated query: returns only name + category of currently available tools.
  const tools = await fetchQuery(api.tools.listPublic, {});

  return (
    <main>
      <section className="hero">
        <h1>LendLoop</h1>
        <p>Borrow what you need. Lend what you don&apos;t.</p>
        <Show when="signed-out">
          <SignInButton mode="modal">
            <button className="primary">Sign in to lend or borrow</button>
          </SignInButton>
        </Show>
        <Show when="signed-in">
          <Link href="/board" className="button primary">
            Go to the board
          </Link>
        </Show>
      </section>

      <h2>Available now</h2>
      {tools.length === 0 ? (
        <p className="muted">Nothing listed yet. Be the first to lend something.</p>
      ) : (
        <div className="grid">
          {tools.map((t) => (
            <div className="card" key={t._id}>
              <h3>{t.name}</h3>
              <span className="pill">{categoryLabel(t.category)}</span>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
