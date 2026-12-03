import { Repeat2 } from "lucide-react";
import Link from "next/link";

export function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="brand" aria-label="LendLoop home">
      <span className="brand-mark">
        <Repeat2 strokeWidth={2.4} />
      </span>
      LendLoop
    </Link>
  );
}
