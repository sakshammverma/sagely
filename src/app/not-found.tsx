import type { Metadata } from "next";
import { PublicShell } from "@/components/public/public-shell";
import { LinkButton } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-md py-20 text-center">
        <p className="text-[12px] font-medium uppercase tracking-[0.16em] text-sage">404</p>
        <h1 className="mt-3 font-display text-[40px] leading-tight">We can’t find that page</h1>
        <p className="mt-3 text-[14.5px] leading-relaxed text-muted">The link may be old, or the address may have a typo.</p>
        <div className="mt-6 flex justify-center gap-2">
          <LinkButton href="/app">Open Sagely</LinkButton>
          <LinkButton href="/" variant="secondary">
            Home page
          </LinkButton>
        </div>
      </div>
    </PublicShell>
  );
}
