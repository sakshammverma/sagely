import Link from "next/link";
import { PublicShell } from "@/components/public/public-shell";

export default function RecapNotFound() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-md py-20 text-center">
        <h1 className="font-display text-[40px] leading-tight text-ink">This recap isn’t available</h1>
        <p className="mt-3 text-[14.5px] leading-relaxed text-muted">
          It may be private, deleted, or its owner may have made their profile private.
        </p>
        <Link href="/explore" className="mt-4 inline-block py-2 text-[14px] font-medium text-primary underline-offset-4 hover:underline">
          Explore public collections
        </Link>
      </div>
    </PublicShell>
  );
}
