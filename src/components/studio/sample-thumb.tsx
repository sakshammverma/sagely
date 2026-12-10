import { Play } from "lucide-react";
import { getSample } from "@/lib/sample-content";
import { cn } from "@/lib/utils";

/** Illustrated thumbnail for the bundled (fictional) samples. */
export function SampleThumb({ sampleKey, className }: { sampleKey: string; className?: string }) {
  const s = getSample(sampleKey);
  return (
    <div
      className={cn("relative flex size-full flex-col justify-end overflow-hidden p-2.5", className)}
      style={{ background: s.thumb.bg, color: s.thumb.fg }}
    >
      <div className="paper absolute inset-0 opacity-40" aria-hidden />
      <span className="relative font-display text-[13px] leading-[1.1] sm:text-[15px]">{s.thumb.caption}</span>
      <span
        className="absolute left-1/2 top-[38%] grid size-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black/25 backdrop-blur-sm"
        aria-hidden
      >
        <Play className="size-3 translate-x-px fill-current" />
      </span>
      <span className="absolute right-1.5 top-1.5 rounded bg-black/30 px-1 text-[9px] font-medium text-white">{s.duration}</span>
    </div>
  );
}
