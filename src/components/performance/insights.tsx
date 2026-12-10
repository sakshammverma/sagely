"use client";

import { useMemo, useState } from "react";
import { Lightbulb, MessageCircle, Sparkles, TrendingDown, TrendingUp } from "lucide-react";
import { Badge, Card, Progress } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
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
  const [ai, setAi] = useState<{ state: "idle" | "loading" | "done" | "error"; recs?: AiRec[]; error?: string }>({
    state: "idle",
  });

  async function askAI() {
    setAi({ state: "loading" });
    try {
      const res = await fetch("/api/insights", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(aggregateForAI(posts)),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setAi({ state: "error", error: data?.error?.message ?? "Couldn’t get recommendations. Please try again." });
        return;
      }
      setAi({ state: "done", recs: data.recommendations });
    } catch {
      setAi({ state: "error", error: "Network error — check your connection and retry." });
    }
  }

  return (
    <section aria-labelledby="insights-h" className="space-y-4">
      <SectionTitle
        id="insights-h"
        title="What’s working for you"
        description="Patterns found in your own posts — with the evidence behind each one."
        action={
          progress.insightsNeeded === 0 && aiAllowed ? (
            <Button
              size="sm"
              variant="secondary"
              leading={<Sparkles className="size-3.5 text-primary" />}
              loading={ai.state === "loading"}
              onClick={askAI}
            >
              Ask AI for recommendations
            </Button>
          ) : null
        }
      />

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
              <Progress value={(progress.measured / INSIGHT_MIN_POSTS) * 100} className="mt-4 max-w-sm" />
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

      {ai.state === "error" ? (
        <p className="rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-[13px] text-danger">{ai.error}</p>
      ) : null}
      {ai.state === "done" && ai.recs ? (
        <Card className="border-primary/25 bg-accent-soft/40 p-5 sm:p-6">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-primary">
            <Sparkles className="size-4" /> AI recommendations
            <span className="font-normal text-muted">· from aggregated stats only</span>
          </div>
          {ai.recs.length ? (
            <ul className="mt-4 space-y-4">
              {ai.recs.map((r, idx) => (
                <li key={idx} className="border-t border-line/70 pt-4 first:border-0 first:pt-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[14px] font-semibold text-ink">{r.title}</span>
                    <Badge tone={CONF[r.confidence].tone}>{CONF[r.confidence].label}</Badge>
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
        <p className="text-[14px] font-medium leading-snug text-ink">{insight.text}</p>
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">{insight.evidence}</p>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          <Badge tone={c.tone}>{c.label}</Badge>
          <Badge tone="outline">n={insight.sampleSize}</Badge>
        </div>
      </div>
    </Card>
  );
}
