import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { SagelyMark } from "@/components/ui/platform-icons";
import { BRAND } from "@/lib/brand";

/** Centred card used by every account page. */
export function AuthCard({ title, intro, children, footer }: { title: string; intro: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-canvas px-4 py-12">
      <div className="w-full max-w-[400px]">
        <Link href="/" className="mx-auto mb-8 flex w-fit items-center gap-2.5">
          <SagelyMark className="size-9" />
          <span className="font-display text-[28px] leading-none tracking-tight">{BRAND.name}</span>
        </Link>
        <div className="rounded-3xl border border-line bg-surface p-6 shadow-soft sm:p-8">
          <h1 className="font-display text-[32px] leading-tight tracking-tight">{title}</h1>
          <p className="mb-6 mt-1.5 text-[14px] text-muted">{intro}</p>
          <Suspense fallback={<div className="skeleton h-40 rounded-2xl" />}>{children}</Suspense>
        </div>
        {footer ? <p className="mt-6 text-center text-[12px] leading-relaxed text-muted">{footer}</p> : null}
      </div>
    </main>
  );
}
