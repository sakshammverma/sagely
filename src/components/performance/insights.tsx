"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Lightbulb, MessageCircle, Sparkles, TrendingDown, TrendingUp } from "lucide-react";
import { Badge, Card, Progress } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { LoadError } from "@/components/ui/load-error";
import { postJson } from "@/lib/api";
import {
  INSIGHT_MIN_POSTS,
  aggregateForAI,
  dataProgress,
  generateInsights,
  type Confidence,
  type Insight,
} from "@/lib/intelligence";
import type { PublishedPost } from "@/lib/types";
import { cn } from "@/lib/utils";
import { SectionTitle } from "./sections";

const CONF: Record<Confidence, { tone: "green" | "sage" | "neutral"; label: string }> = {
  high: { tone: "green", label: "High confidence" },
  medium: { tone: "sage", label: "Medium confidence" },
  low: { tone: "neutral", label: "Early signal" },
};

type AiRec = { title: string; detail: string; basedOn: string; confidence: Confidence };

export function InsightsSection({ posts, aiAllowed }: { posts: PublishedPost[]; aiAllowed: boolean }) {
  const insights = useMemo(() => generateInsights(posts), [posts]);
  const progress = dataProgress(posts);
  const payload = useMemo(() => {
    const p = aggregateForAI(posts);
    // The API takes rates up to 100%; a mistyped post can push a group past that.
    const cap = <T extends { avgER: number }>(x: T): T => ({ ...x, avgER: Math.min(100, x.avgER) });
    return { totals: cap(p.totals), groups: p.groups.map(cap) };
  }, [posts]);
  const payloadKey = JSON.stringify(payload);
  const [ai, setAi] = useState<{ loading: boolean; error?: string; result?: { recs: AiRec[]; payloadKey: string } }>({
    loading: false,
  });
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  async function askAI() {
    request.current?.abort();
    const ctrl = new AbortController();
    request.current = ctrl;
    setAi((s) => ({ loading: true, result: s.result }));
    const res = await postJson<{ recommendations: AiRec[] }>("/api/insights", payload, ctrl.signal);
    if (ctrl.signal.aborted) return;
    if (res.ok && Array.isArray(res.recommendations)) {
      setAi({ loading: false, result: { recs: res.recommendations, payloadKey } });
    } else {
      const error = res.ok ? undefined : res.error?.message;
      setAi((s) => ({ loading: false, result: s.result, error: error ?? "Please try again in a moment." }));
    }
  }

  // Removing posts can drop below the minimum, where asking is no longer offered.
  const canAsk = progress.insightsNeeded === 0 && aiAllowed;
  const stale = Boolean(ai.result && ai.result.payloadKey !== payloadKey);

  return (
    <section aria-labelledby="insights-h" className="space-y-4">
      <SectionTitle
        id="insights-h"
        title="What’s working for you"
        description="Patterns found in your own posts — with the evidence behind each one."
        action={
          canAsk ? (
            <Button
              size="sm"
              variant="secondary"
              leading={<Sparkles className="size-3.5 text-primary" />}
              loading={ai.loading}
              onClick={askAI}
            >
              Ask AI for recommendations
            </Button>
          ) : null
        }
      />

      <p role="status" className="sr-only">
        {ai.loading ? "Getting AI recommendations…" : canAsk && ai.result && !ai.error ? "AI recommendations ready." : ""}
      </p>
      {canAsk && ai.error ? <LoadError title="Couldn’t get recommendations" message={ai.error} onRetry={askAI} /> : null}
      {canAsk && ai.result ? (
        <Card className="border-primary/25 bg-accent-soft/40 p-5 sm:p-6">
          <h3 className="flex flex-wrap items-center gap-x-2 text-[13px] font-semibold text-primary">
            <Sparkles className="size-4 shrink-0" /> AI recommendations
            <span className="font-normal text-muted">· from aggregated stats only</span>
          </h3>
          {stale ? (
            <p className="mt-2 text-[12.5px] text-warn">Your numbers have changed since these were written. Ask again to refresh them.</p>
          ) : null}
          {ai.result.recs.length ? (
            <ul className="mt-4 space-y-4">
              {ai.result.recs.map((r, idx) => (
                <li key={idx} className="border-t border-line/70 pt-4 first:border-0 first:pt-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[14px] font-semibold text-ink">{r.title}</span>
                    <Badge tone={(CONF[r.confidence] ?? CONF.low).tone}>{(CONF[r.confidence] ?? CONF.low).label}</Badge>
                  </div>
                  <p className="mt-1 text-[13.5px] leading-relaxed text-ink-soft">{r.detail}</p>
                  <p className="mt-1 text-[12px] text-muted">Based on: {r.basedOn}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-[13px] text-muted">The data doesn’t support a specific recommendation yet.</p>
          )}
        </Card>
      ) : null}

      {progress.insightsNeeded > 0 ? (
        <Card className="p-5 sm:p-6">
          <div className="flex items-start gap-4">
            <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-primary">
              <Lightbulb className="size-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[14.5px] font-semibold text-ink">
                Log {progress.insightsNeeded} more post{progress.insightsNeeded === 1 ? "" : "s"} with metrics to unlock insights
              </p>
              <p className="mt-1 text-[13px] leading-relaxed text-muted">
                We only surface a pattern once there’s enough of your own data to back it — at least {INSIGHT_MIN_POSTS} posts
                with impressions, and 3+ posts in any group we compare.
              </p>
              <Progress value={(progress.measured / INSIGHT_MIN_POSTS) * 100} label="Posts with impressions" className="mt-4 max-w-sm" />
              <p className="mt-1.5 text-[12px] tabular-nums text-muted">
                {progress.measured} of {INSIGHT_MIN_POSTS} posts
              </p>
            </div>
          </div>
        </Card>
      ) : insights.length === 0 ? (
        <Card className="p-5 text-[13.5px] leading-relaxed text-muted sm:p-6">
          No clear patterns yet — your posts are performing fairly evenly across hooks, topics and formats. Keep logging; differences
          usually emerge after 10–15 posts.
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {insights.map((i) => (
            <InsightCard key={i.id} insight={i} />
          ))}
        </div>
      )}

      <p className="text-[12px] leading-relaxed text-muted">
        These are correlations in your own data, not proof of cause — audience, timing and topic all overlap. Treat each one as an
        experiment worth running, and confidence grows as you log more posts.
      </p>
    </section>
  );
}

function InsightCard({ insight }: { insight: Insight }) {
  const negative = insight.id.includes("-worst-");
  const Icon = insight.kind === "comments" ? MessageCircle : negative ? TrendingDown : TrendingUp;
  const c = CONF[insight.confidence];
  return (
    <Card className="flex gap-3.5 p-4 sm:p-5">
      <div
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-xl",
          negative ? "bg-warn-soft text-warn" : "bg-accent-soft text-primary",
        )}
      >
        <Icon className="size-4" />
      </div>
      <div className="min-w-0">
        <p className="text-[14px] font-medium leading-snug text-ink [overflow-wrap:anywhere]">{insight.text}</p>
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">{insight.evidence}</p>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          <Badge tone={c.tone}>{c.label}</Badge>
          <Badge tone="outline">n={insight.sampleSize}</Badge>
        </div>
      </div>
    </Card>
  );
}
