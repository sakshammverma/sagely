import Link from "next/link";
import type { ReactNode } from "react";
import { SagelyMark } from "@/components/ui/platform-icons";
import { BRAND } from "@/lib/brand";
import { PublicAccountLinks } from "./public-account-links";

/**
 * Chrome for public, no-login pages (/u/…, /explore, /c/…, /r/…).
 * Visitors can browse everything public without an account.
 */
export function PublicShell({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <header className="sticky top-0 z-40 border-b border-line/80 bg-canvas/85 backdrop-blur-xl">
        <div className="mx-auto flex h-14 w-full max-w-[1200px] items-center gap-3 px-4 sm:px-8">
          <Link href="/" className="flex items-center gap-2" aria-label={`${BRAND.name} home`}>
            <SagelyMark className="size-7" />
            <span className="font-display text-[23px] leading-none tracking-tight max-[369px]:hidden">{BRAND.name}</span>
          </Link>
          <nav className="ml-2 flex items-center gap-1" aria-label="Public">
            <Link href="/explore" className="rounded-full px-3 py-1.5 text-[13.5px] font-medium text-ink-soft hover:bg-cream hover:text-ink">
              Explore
            </Link>
          </nav>
          <div className="ml-auto">
            <PublicAccountLinks />
          </div>
        </div>
      </header>
      <main className={wide ? "mx-auto w-full max-w-[1200px] flex-1 px-4 py-8 sm:px-8" : "mx-auto w-full max-w-[1040px] flex-1 px-4 py-8 sm:px-8"}>
        {children}
      </main>
      <footer className="border-t border-line px-4 py-8 text-center text-[12px] text-faint">
        Videos belong to their creators and open on the original platform. {BRAND.name} stores links and notes only.
        <span className="mt-1 flex justify-center gap-2">
          <Link href="/privacy" className="px-2 py-1.5 hover:text-ink">Privacy</Link>
          <Link href="/terms" className="px-2 py-1.5 hover:text-ink">Terms</Link>
        </span>
      </footer>
    </div>
  );
}
