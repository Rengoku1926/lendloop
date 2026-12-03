import { Show, SignInButton, SignUpButton } from "@clerk/nextjs";
import { fetchQuery } from "convex/nextjs";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Brand } from "@/components/Brand";
import { Landing } from "@/components/Landing";
import { api } from "@/convex/_generated/api";

// Always render with fresh availability.
export const dynamic = "force-dynamic";

export default async function PublicPage() {
  // Unauthenticated query: name + category of currently available tools only.
  const tools = await fetchQuery(api.tools.listPublic, {});

  const primaryCta = (
    <>
      <Show when="signed-out">
        <SignInButton mode="modal">
          <button className="btn btn-primary btn-lg">
            Sign in to lend or borrow <ArrowRight />
          </button>
        </SignInButton>
      </Show>
      <Show when="signed-in">
        <Link href="/board" className="btn btn-primary btn-lg">
          Open your board <ArrowRight />
        </Link>
      </Show>
    </>
  );

  const navActions = (
    <>
      <Show when="signed-out">
        <SignInButton mode="modal">
          <button className="btn btn-quiet btn-sm">Sign in</button>
        </SignInButton>
        <SignUpButton mode="modal">
          <button className="btn btn-primary btn-sm">Get started</button>
        </SignUpButton>
      </Show>
      <Show when="signed-in">
        <Link href="/board" className="btn btn-primary btn-sm">
          Go to the board <ArrowRight />
        </Link>
      </Show>
    </>
  );

  return <Landing tools={tools} brand={<Brand />} navActions={navActions} primaryCta={primaryCta} />;
}
