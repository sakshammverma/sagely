"use client";

import { useMemo } from "react";
import { BrainCircuit } from "lucide-react";
import { Badge, Card } from "@/components/ui/primitives";
import { Disclosure, Switch } from "@/components/ui/interactive";
import { useUpgrade } from "@/components/app/upgrade";
import { buildPerformanceContext, dataProgress } from "@/lib/intelligence";
import { canUse } from "@/lib/plans";
import { useWorkspace, workspace } from "@/lib/store";
import type { PublishedPost } from "@/lib/types";

/**
 * Shows exactly what performance context is sent to generation, and lets the
 * user turn the feedback loop on/off.
 */
export function GenerationContextCard({ posts, example }: { posts: PublishedPost[]; example: boolean }) {
  const ws = useWorkspace();
  const { open } = useUpgrade();
  const allowed = canUse(ws.plan, "performanceGeneration");
  const ctx = useMemo(() => buildPerformanceContext(posts), [posts]);
  const on = ws.preferences.usePerformanceInsights;
  const { contextNeeded } = dataProgress(posts);

  const rows: [string, string[]][] = ctx
    ? [
        ["Hook types", ctx.bestHookCategories],
        ["Styles", ctx.bestStyles],
        ["Formats", ctx.bestFormats],
        ["Topics", ctx.bestTopics],
      ]
    : [];

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-5 p-5 sm:p-6 md:flex-row md:items-start md:justify-between">
        <div className="flex gap-3.5">
          <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-[#f5f1e8]">
            <BrainCircuit className="size-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-[15px] font-semibold text-ink">Learn from my results when generating</h3>
              {!allowed ? <Badge tone="green">Pro</Badge> : null}
            </div>
            <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-muted">
              When on, new posts lean towards the hooks, formats, styles and topics that have worked for you — while staying true
              to the source video. You can also switch it off per generation in the studio.
            </p>
          </div>
        </div>
        <div className="shrink-0 md:w-52">
          {allowed ? (
            <Switch
              checked={on}
              ariaLabel="Learn from my results when generating"
              onChange={(v) => workspace.setUsePerformanceInsights(v)}
              label={on ? "On" : "Off"}
            />
          ) : (
            <button
              type="button"
              onClick={() => open("Performance-informed generation uses what has worked for your audience to shape every new post.")}
              className="-my-1.5 py-1.5 text-[13px] font-medium text-primary underline-offset-4 hover:underline"
            >
              Unlock with Pro <span aria-hidden>→</span>
            </button>
          )}
        </div>
      </div>

      <div className="border-t border-line bg-canvas/50 px-5 py-4 sm:px-6">
        {example ? (
          <p className="mb-3 text-[12px] text-warn">Previewing with example data — with your real posts, this is what would be sent.</p>
        ) : null}
        {ctx ? (
          <>
            <p className="text-[12.5px] text-muted">
              {allowed && on && !example ? "Context sent with each generation" : "Context that would be sent with each generation"} · based on <span className="font-medium text-ink">{ctx.sampleSize} posts</span>
            </p>
            <dl className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-2">
              {rows.map(([k, v]) => (
                <div key={k} className="flex gap-2 text-[13px]">
                  <dt className="w-20 shrink-0 text-muted">{k}</dt>
                  <dd className="min-w-0 text-ink [overflow-wrap:anywhere]">{v.length ? v.join(", ") : <span className="text-faint">No clear winner yet</span>}</dd>
                </div>
              ))}
            </dl>
            <Disclosure title="Exact payload" description="What the AI receives — no post text beyond your top 3 hooks." className="mt-4">
              <pre
                tabIndex={0}
                role="region"
                aria-label="Exact payload"
                className="thin-scroll max-h-72 overflow-auto whitespace-pre-wrap font-mono text-[11.5px] leading-relaxed text-ink-soft"
              >
                {JSON.stringify(ctx, null, 2)}
              </pre>
            </Disclosure>
          </>
        ) : (
          <p className="text-[13px] text-muted">
            Nothing is sent yet. Personalisation starts after {contextNeeded} more post{contextNeeded === 1 ? "" : "s"} with impressions,
            so it’s based on evidence rather than guesswork.
          </p>
        )}
      </div>
    </Card>
  );
}
