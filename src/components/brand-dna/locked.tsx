"use client";

import type { ReactNode } from "react";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useUpgrade } from "@/components/app/upgrade";
import { cn } from "@/lib/utils";

/** Blurred preview of a gated section with an upgrade CTA on top. */
export function Locked({
  locked,
  children,
  title = "Part of Pro",
  description = "Unlock your full Brand DNA, editing and refinement.",
  className,
}: {
  locked: boolean;
  children: ReactNode;
  title?: string;
  description?: string;
  className?: string;
}) {
  const { open } = useUpgrade();
  if (!locked) return <>{children}</>;
  return (
    <div className={cn("relative overflow-clip rounded-[var(--radius-card)]", className)}>
      <div className="pointer-events-none select-none blur-[6px] saturate-50" aria-hidden inert>
        {children}
      </div>
      <div className="absolute inset-0 grid place-items-center bg-canvas/40 p-6">
        {/* Sticky, so the way to unlock a section several screens tall stays in view. */}
        <div className="sticky bottom-24 top-24 max-w-xs rounded-2xl border border-line bg-surface/95 p-5 text-center shadow-lift backdrop-blur">
          <div className="mx-auto mb-3 grid size-10 place-items-center rounded-full bg-accent text-primary">
            <Lock className="size-4" />
          </div>
          <p className="text-[14px] font-semibold text-ink">{title}</p>
          <p className="mt-1 text-[12.5px] leading-relaxed text-muted">{description}</p>
          <Button size="sm" className="mt-4" onClick={() => open(description)}>
            See Pro
          </Button>
        </div>
      </div>
    </div>
  );
}
