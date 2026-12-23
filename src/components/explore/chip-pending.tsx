"use client";

import { useLinkStatus } from "next/link";
import { cn } from "@/lib/utils";

/** Fills its category link while the results for it load. */
export function ChipPending() {
  const { pending } = useLinkStatus();
  return (
    <span
      aria-hidden
      className={cn("pointer-events-none absolute inset-0 rounded-full bg-ink/10", pending ? "animate-pulse" : "hidden")}
    />
  );
}
