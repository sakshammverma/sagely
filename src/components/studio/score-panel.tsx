"use client";

import { Gauge, Lightbulb, Lock } from "lucide-react";
import type { ScoreReport } from "@/lib/scoring";
import { cn } from "@/lib/utils";

function tone(score: number) {
  return score >= 80 ? "text-primary" : score >= 60 ? "text-warn" : "text-danger";
}
function bar(score: number) {
  return score >= 80 ? "bg-primary" : score >= 60 ? "bg-warn" : "bg-danger";
}

export function ScorePanel({
  report,
  canSeeSuggestions,
  onUpgrade,
}: {
  report: ScoreReport;
  canSeeSuggestions: boolean;
  onUpgrade: () => void;
}) {
  const r = 26;
  const c = 2 * Math.PI * r;
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 shadow-soft sm:p-5">
      <div className="flex items-center gap-4">
        <div className="relative size-[68px] shrink-0">
          <svg viewBox="0 0 64 64" className="size-full -rotate-90" aria-hidden>
            <circle cx="32" cy="32" r={r} fill="none" stroke="#efe9dc" strokeWidth="6" />
            <circle
              cx="32"
              cy="32"
              r={r}
              fill="none"
              strokeWidth="6"
              strokeLinecap="round"
              className={cn("transition-[stroke-dashoffset] duration-700", tone(report.overall))}
              stroke="currentColor"
              strokeDasharray={c}
              strokeDashoffset={c * (1 - report.overall / 100)}
            />
          </svg>
          <span className={cn("absolute inset-0 grid place-items-center text-[19px] font-semibold tabular-nums", tone(report.overall))}>
            <span>
              {report.overall}
              <span className="sr-only"> out of 100</span>
            </span>
          </span>
        </div>
        <div>
          <p className="flex items-center gap-1.5 text-[14px] font-semibold text-ink">
            <Gauge className="size-4 text-sage" /> Content score
          </p>
          <p className="mt-0.5 text-[12.5px] leading-snug text-muted">
            Updates as you edit. Based on hook, readability, structure and platform norms.
          </p>
        </div>
      </div>

      <ul className="mt-4 space-y-2.5">
        {report.dimensions.map((d) => (
          <li key={d.key}>
            <div className="flex items-baseline justify-between gap-2 text-[12.5px]">
              <span className="shrink-0 font-medium text-ink-soft">
                {d.label}
                <span className="sr-only">: {d.score} out of 100.</span>
              </span>
              <span className="truncate text-[11.5px] text-muted">{d.note}</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-cream">
              <div className={cn("h-full rounded-full transition-[width] duration-700", bar(d.score))} style={{ width: `${d.score}%` }} />
            </div>
          </li>
        ))}
      </ul>

      {report.suggestions.length ? (
        <div className="mt-4 border-t border-line pt-4">
          <p className="mb-2 flex items-center gap-1.5 text-[12.5px] font-medium text-ink">
            <Lightbulb className="size-3.5 text-warn" /> Suggestions
          </p>
          {canSeeSuggestions ? (
            <ul className="space-y-2">
              {report.suggestions.map((s) => (
                <li key={s} className="rounded-xl bg-canvas px-3 py-2 text-[12.5px] leading-snug text-ink-soft">
                  {s}
                </li>
              ))}
            </ul>
          ) : (
            <button
              type="button"
              onClick={onUpgrade}
              className="relative block w-full overflow-hidden rounded-xl bg-canvas px-3 py-3 text-left"
            >
              <span aria-hidden className="block select-none text-[12.5px] leading-snug text-ink-soft blur-[3px]">
                {report.suggestions[0]}
              </span>
              <span className="absolute inset-0 flex items-center justify-center gap-1.5 text-[12.5px] font-medium text-primary">
                <Lock className="size-3.5" /> {report.suggestions.length} suggestion{report.suggestions.length === 1 ? "" : "s"} on Pro
              </span>
            </button>
          )}
        </div>
      ) : (
        <p className="mt-4 border-t border-line pt-4 text-[12.5px] text-muted">No obvious issues. Ship it.</p>
      )}
    </div>
  );
}
