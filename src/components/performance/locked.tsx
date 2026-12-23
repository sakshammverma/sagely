"use client";

import type { ReactNode } from "react";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useUpgrade } from "@/components/app/upgrade";
import { cn } from "@/lib/utils";

/**
 * Renders a tasteful, blurred preview of a Pro section with an upgrade
 * prompt on top. Both share one grid cell, so a short preview still makes room
 * for the prompt. Content underneath is inert and hidden from assistive tech.
 */
export function Locked({
  locked,
  title,
  reason,
  children,
  className,
}: {
  locked: boolean;
  title: string;
  reason: string;
  children: ReactNode;
  className?: string;
}) {
  const { open } = useUpgrade();
  if (!locked) return <>{children}</>;
  return (
    <div className={cn("grid", className)}>
      <div aria-hidden inert className="pointer-events-none col-start-1 row-start-1 min-w-0 select-none opacity-60 blur-[3px] saturate-50">
        {children}
      </div>
      <div className="relative col-start-1 row-start-1 grid place-items-center p-4">
        <div className="max-w-sm rounded-2xl border border-line bg-surface/95 p-5 text-center shadow-lift backdrop-blur">
          <div className="mx-auto mb-3 grid size-10 place-items-center rounded-full bg-accent text-primary">
            <Lock className="size-4" />
          </div>
          <h3 className="text-[14.5px] font-semibold text-ink">{title}</h3>
          <p className="mt-1 text-[13px] leading-relaxed text-muted">{reason}</p>
          <Button size="sm" className="mt-4" onClick={() => open(reason)}>
            Unlock with Pro
          </Button>
        </div>
      </div>
    </div>
  );
}
