import { PublicShell } from "@/components/public/public-shell";
import { LinkButton } from "@/components/ui/button";

export default function ProfileNotFound() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-md py-20 text-center">
        <p className="text-[12px] font-medium uppercase tracking-[0.16em] text-sage">Not found</p>
        <h1 className="mt-3 font-display text-[40px] leading-tight">This page isn’t available</h1>
        <p className="mt-3 text-[14.5px] leading-relaxed text-muted">
          The profile or collection may be private, renamed, or no longer exist.
        </p>
        <LinkButton href="/explore" className="mt-6">
          Explore public collections
        </LinkButton>
      </div>
    </PublicShell>
  );
}
