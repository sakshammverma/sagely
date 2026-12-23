"use client";

import { useState } from "react";
import { SAMPLES } from "@/lib/sample-content";
import type { SavedCreation } from "@/lib/types";
import { SourceIcon } from "@/components/ui/platform-icons";
import { cn } from "@/lib/utils";

/** Thumbnail for a saved creation: real thumbnail, sample illustration, or a calm placeholder. */
export function SourceThumb({
  creation,
  className,
  showCaption = true,
}: {
  creation: Pick<SavedCreation, "thumbnailUrl" | "sourceUrl" | "sourcePlatform" | "isSample" | "title">;
  className?: string;
  showCaption?: boolean;
}) {
  // Instagram thumbnail links expire, so a saved one can stop loading.
  const [broken, setBroken] = useState<string | null>(null);
  // cn() can’t resolve conflicts, so only round the corners when the caller doesn’t.
  const base = /(^|\s)rounded-/.test(className ?? "") ? className : cn("rounded-xl", className);
  const sample = creation.isSample ? SAMPLES.find((s) => s.url === creation.sourceUrl) : undefined;

  if (creation.thumbnailUrl && creation.thumbnailUrl !== broken) {
    return (
      <div className={cn("relative overflow-hidden bg-cream", base)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={creation.thumbnailUrl}
          alt=""
          className="size-full object-cover"
          loading="lazy"
          onError={() => setBroken(creation.thumbnailUrl)}
        />
        <span className="absolute bottom-1.5 left-1.5 grid size-6 place-items-center rounded-md bg-surface/90 shadow-soft">
          <SourceIcon platform={creation.sourcePlatform} className="size-3.5" />
        </span>
      </div>
    );
  }

  if (sample) {
    return (
      <div
        className={cn("relative flex items-end overflow-hidden p-2.5", base)}
        style={{ background: sample.thumb.bg, color: sample.thumb.fg }}
      >
        <div className="paper absolute inset-0 opacity-40" aria-hidden />
        {showCaption ? (
          <span className="relative font-display text-[15px] leading-[1.05]">{sample.thumb.caption}</span>
        ) : null}
        <span className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-md bg-surface/90">
          <SourceIcon platform={creation.sourcePlatform} className="size-3.5" />
        </span>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative grid place-items-center overflow-hidden border border-line bg-gradient-to-br from-accent-soft to-cream",
        base,
      )}
    >
      <SourceIcon platform={creation.sourcePlatform} className="size-5 opacity-80" />
    </div>
  );
}
