import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type CompareRow = {
  key: string;
  label: ReactNode;
  value: number;
  n: number;
  /** Optional trailing note, e.g. "+32% vs avg" */
  note?: ReactNode;
};

/**
 * Horizontal comparison bars with an optional baseline marker (e.g. the
 * user's overall average). The leading row is emphasised.
 */
export function CompareBars({
  rows,
  baseline,
  format = (v) => v.toFixed(1),
  baselineLabel = "Your average",
  minN = 1,
  className,
}: {
  rows: CompareRow[];
  baseline?: number | null;
  format?: (v: number) => string;
  baselineLabel?: string;
  /** Rows with fewer posts render muted (not enough evidence). */
  minN?: number;
  className?: string;
}) {
  const max = Math.max(baseline ?? 0, ...rows.map((r) => r.value)) * 1.08 || 1;
  const topKey = rows.filter((r) => r.n >= minN && r.value > 0).sort((a, b) => b.value - a.value)[0]?.key;

  return (
    <div className={cn("space-y-3", className)}>
      {rows.map((r) => {
        const weak = r.n < minN;
        const top = r.key === topKey;
        return (
          <div key={r.key}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[13px]">
              <span className={cn("min-w-0 [overflow-wrap:anywhere]", top ? "font-medium text-ink" : "text-ink-soft", weak && "text-muted")}>
                {r.label}
              </span>
              <span className="flex shrink-0 items-baseline gap-2 tabular-nums">
                {r.note ? <span className="text-[11.5px] text-muted">{r.note}</span> : null}
                <span className={cn("font-semibold", top ? "text-primary" : "text-ink", weak && "font-normal text-muted")}>
                  {format(r.value)}
                </span>
                <span className="w-9 text-right text-[11px] text-faint">n={r.n}</span>
              </span>
            </div>
            <div className="relative h-2 rounded-full bg-cream">
              <div
                className={cn(
                  "h-full rounded-full transition-[width] duration-700 ease-[var(--ease-out-soft)]",
                  top ? "bg-primary" : weak ? "bg-line-strong" : "bg-sage-soft",
                )}
                style={{ width: `${Math.max(2, (r.value / max) * 100)}%` }}
              />
              {baseline ? (
                <span
                  className="absolute -top-1 h-4 w-px bg-ink/40"
                  style={{ left: `${(baseline / max) * 100}%` }}
                  aria-hidden
                />
              ) : null}
            </div>
          </div>
        );
      })}
      {baseline ? (
        <p className="flex items-center gap-1.5 pt-1 text-[11.5px] text-muted">
          <span className="inline-block h-3 w-px bg-ink/40" aria-hidden />
          {baselineLabel}: {format(baseline)}
        </p>
      ) : null}
    </div>
  );
}
