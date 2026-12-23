"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Brain, Quote, RefreshCw, Sparkles, Target, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/primitives";
import type { ApiErrorBody, ContentAnalysis } from "@/lib/types";
import { cn } from "@/lib/utils";

const STAGES = ["Reading the transcript", "Finding the core message", "Pulling quotes & hooks", "Mapping the audience"];

export function ProcessingSteps({ stages = STAGES, active = true }: { stages?: string[]; active?: boolean }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setI((x) => Math.min(x + 1, stages.length - 1)), 2600);
    return () => clearInterval(t);
  }, [active, stages.length]);
  return (
    <>
      <p role="status" className="sr-only">
        {stages[i]}…
      </p>
      <ol className="space-y-2.5">
        {stages.map((s, idx) => (
          <li
            key={s}
            className={cn(
              "flex items-center gap-3 text-[13px] transition-all duration-500",
              idx < i ? "text-ink-soft" : idx === i ? "text-ink" : "text-faint",
            )}
          >
            <span className="relative grid size-5 place-items-center">
              {idx < i ? (
                <span className="grid size-5 place-items-center rounded-full bg-accent text-primary">
                  <svg viewBox="0 0 12 12" className="size-2.5" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M2.5 6.5l2.2 2L9.5 3.8" />
                  </svg>
                </span>
              ) : idx === i ? (
                <>
                  <span className="absolute size-5 animate-breathe rounded-full bg-accent" />
                  <span className="relative size-2 rounded-full bg-primary" />
                </>
              ) : (
                <span className="size-1.5 rounded-full bg-line-strong" />
              )}
            </span>
            {s}
            {idx === i ? <span className="text-faint">…</span> : null}
          </li>
        ))}
      </ol>
    </>
  );
}

export function UnderstandingPanel({
  analysis,
  loading,
  error,
  isSample,
  onRetry,
}: {
  analysis: ContentAnalysis | null;
  loading: boolean;
  error: ApiErrorBody | null;
  isSample: boolean;
  onRetry: () => void;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <Card className="p-5 sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-xl bg-accent text-primary">
            <Brain className="size-4" />
          </span>
          <div>
            <h2 className="text-[15px] font-semibold">Content understanding</h2>
            <p className="text-[12.5px] text-muted">What the AI took from your video</p>
          </div>
        </div>
        {isSample ? <Badge tone="warn">Pre-written sample</Badge> : null}
      </div>

      {loading ? (
        <div className="rounded-2xl border border-line bg-canvas/60 p-4">
          <ProcessingSteps />
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-line bg-canvas/60 p-4">
          <div className="flex gap-2.5 text-[13px] leading-snug text-ink-soft">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warn" />
            <span>{error.message}</span>
          </div>
          {error.code !== "not_configured" ? (
            <Button variant="secondary" size="sm" className="mt-3" leading={<RefreshCw className="size-3.5" />} onClick={onRetry}>
              Try again
            </Button>
          ) : (
            <p className="mt-2 text-[12.5px] text-muted">
              You can still generate once AI is configured — or explore the pre-written sample to see the experience.
            </p>
          )}
        </div>
      ) : analysis ? (
        <div className="space-y-4 animate-fade-in">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-sage">Main topic</p>
            <p className="mt-1 font-display text-[21px] leading-snug text-ink">{analysis.mainTopic}</p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <Badge tone="sage" className="gap-1">
              <Users className="size-3 shrink-0" />
              <span className="whitespace-normal">{analysis.targetAudience}</span>
            </Badge>
            <Badge tone="neutral">
              <span className="whitespace-normal">{analysis.tone}</span>
            </Badge>
            <Badge tone="outline" className="capitalize">
              {analysis.sentiment}
            </Badge>
          </div>

          <Section icon={<Target className="size-3.5" />} title="Key takeaways">
            <ul className="space-y-1.5">
              {analysis.keyTakeaways.slice(0, expanded ? undefined : 3).map((t, i) => (
                <li key={`${i}-${t}`} className="flex gap-2 text-[13px] leading-snug text-ink-soft">
                  <span className="mt-[7px] size-1 shrink-0 rounded-full bg-sage" />
                  {t}
                </li>
              ))}
            </ul>
          </Section>

          {expanded ? (
            <>
              {analysis.insights.length ? (
                <Section icon={<Sparkles className="size-3.5" />} title="Insights">
                  <ul className="space-y-1.5">
                    {analysis.insights.map((t, i) => (
                      <li key={`${i}-${t}`} className="text-[13px] leading-snug text-ink-soft">
                        {t}
                      </li>
                    ))}
                  </ul>
                </Section>
              ) : null}
              {analysis.quotes.length ? (
                <Section icon={<Quote className="size-3.5" />} title="Quotable lines">
                  <div className="space-y-2">
                    {analysis.quotes.map((q, i) => (
                      <blockquote key={`${i}-${q}`} className="border-l-2 border-sage/60 pl-3 font-display text-[16px] leading-snug text-ink">
                        “{q.replace(/^["“]|["”]$/g, "")}”
                      </blockquote>
                    ))}
                  </div>
                </Section>
              ) : null}
              {analysis.hooks.length ? (
                <Section icon={<Sparkles className="size-3.5" />} title="Potential hooks">
                  <ul className="space-y-1.5">
                    {analysis.hooks.map((h, i) => (
                      <li key={`${i}-${h}`} className="rounded-lg bg-canvas px-3 py-2 text-[13px] text-ink">
                        {h}
                      </li>
                    ))}
                  </ul>
                </Section>
              ) : null}
            </>
          ) : null}

          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded((e) => !e)}
            className="-my-2 py-2 text-[12.5px] font-medium text-primary hover:underline"
          >
            {expanded ? "Show less" : "Show insights, quotes & hooks"}
          </button>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-line-strong p-4 text-[13px] text-muted">
          <p>This draft was saved without a summary. We can pull out the topic, takeaways, quotes and hooks from its transcript.</p>
          <Button variant="secondary" size="sm" className="mt-3" leading={<Brain className="size-3.5" />} onClick={onRetry}>
            Read the transcript
          </Button>
        </div>
      )}
    </Card>
  );
}

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 flex items-center gap-1.5 text-[12px] font-medium text-muted">
        {icon}
        {title}
      </p>
      {children}
    </div>
  );
}
