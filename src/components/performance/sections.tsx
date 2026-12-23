"use client";

import { useMemo, useState } from "react";
import { ArrowDownRight, ArrowUpRight, Crown, Eye, Gauge, Layers, Trophy } from "lucide-react";
import { Badge, Card, CardHeader } from "@/components/ui/primitives";
import { Segmented } from "@/components/ui/interactive";
import { TargetIcon } from "@/components/ui/platform-icons";
import { TrendChart } from "@/components/charts/trend-chart";
import { CompareBars } from "@/components/charts/compare-bars";
import { Sparkline } from "@/components/charts/sparkline";
import { HOOK_CATEGORIES } from "@/lib/options";
import {
  byFormat,
  byHook,
  byLength,
  byStyle,
  byTopic,
  byWeekday,
  formatCount,
  formatER,
  hookLabel,
  measured,
  overview,
  platformLabel,
  weeklyTrend,
  type GroupStat,
} from "@/lib/intelligence";
import type { PublishedPost } from "@/lib/types";
import { cn } from "@/lib/utils";

/* ── Overall performance ──────────────────────────────────── */

export function OverviewSection({ posts }: { posts: PublishedPost[] }) {
  const o = useMemo(() => overview(posts), [posts]);
  const trend = useMemo(() => weeklyTrend(posts), [posts]);
  const [metric, setMetric] = useState<"impressions" | "er">("impressions");

  const tiles = [
    {
      icon: Layers,
      label: "Posts logged",
      value: String(o.totalPosts),
      sub: o.measuredPosts === o.totalPosts ? "All with metrics" : `${o.measuredPosts} with metrics`,
      spark: trend.map((t) => t.n),
    },
    {
      icon: Eye,
      label: "Impressions",
      value: o.measuredPosts ? formatCount(o.totalImpressions) : "—",
      sub: o.measuredPosts ? `${formatCount(o.totalImpressions / Math.max(1, o.measuredPosts))} per post` : "Add metrics to see reach",
      spark: trend.map((t) => (t.n ? t.impressions : null)),
    },
    {
      icon: Gauge,
      label: "Avg. engagement rate",
      value: o.avgER !== null ? formatER(o.avgER) : "—",
      sub: "Interactions ÷ impressions",
      spark: trend.map((t) => t.avgER),
    },
    {
      icon: Crown,
      label: "Best platform",
      value: o.bestPlatform ? platformLabel(o.bestPlatform.key as "linkedin" | "x") : "—",
      sub: o.bestPlatform ? `${formatER(o.bestPlatform.avgER)} avg · n=${o.bestPlatform.n}` : "Needs metrics",
      spark: null,
    },
  ];

  const chartData = trend.map((t) => ({
    label: `Week of ${t.label}`,
    value: metric === "impressions" ? (t.n ? t.impressions : null) : t.avgER,
    sub: t.n ? `${t.n} post${t.n === 1 ? "" : "s"}` : undefined,
  }));

  return (
    <section aria-labelledby="overall-h" className="space-y-4">
      <SectionTitle id="overall-h" title="Overall performance" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((t) => (
          <Card key={t.label} className="p-4 sm:p-5">
            <div className="flex items-center gap-2 text-[12.5px] text-muted">
              <t.icon className="size-3.5 text-sage" />
              {t.label}
            </div>
            <div className="mt-2 font-display text-[30px] leading-none tracking-tight text-ink sm:text-[34px]">{t.value}</div>
            <div className="mt-1.5 text-[12px] text-muted">{t.sub}</div>
            {t.spark ? <Sparkline values={t.spark} className="mt-3 h-7" /> : null}
          </Card>
        ))}
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            className="flex-wrap"
            title="Trend over time"
            description={metric === "impressions" ? "Weekly totals from the posts you’ve logged." : "Weekly average across the posts you’ve logged."}
            action={
              <Segmented
                size="sm"
                value={metric}
                onChange={setMetric}
                ariaLabel="Trend metric"
                options={[
                  { value: "impressions", label: "Impressions" },
                  { value: "er", label: "Engagement" },
                ]}
              />
            }
          />
          <div className="px-5 pb-5 pt-8 sm:px-6">
            <TrendChart
              data={chartData}
              height={190}
              format={(v) => (metric === "impressions" ? `${formatCount(v)} impressions` : `${formatER(v)} avg ER`)}
              ariaLabel={`Weekly ${metric === "impressions" ? "impressions" : "engagement rate"}`}
            />
          </div>
        </Card>

        <Card className="flex flex-col">
          <CardHeader title="Best-performing post" description="Highest engagement rate so far." />
          {o.best ? (
            <div className="flex flex-1 flex-col px-5 pb-5 pt-4 sm:px-6">
              <div className="flex items-center gap-2 text-[12px] text-muted">
                <TargetIcon platform={o.best.platform} className="size-3.5 shrink-0" />
                <span className="shrink-0">
                  {new Date(o.best.publishedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                </span>
                {o.best.topic ? <span className="min-w-0 [overflow-wrap:anywhere]">· {o.best.topic}</span> : null}
              </div>
              <div className="mt-3 flex-1">
                <blockquote className="line-clamp-6 [overflow-wrap:anywhere] font-display text-[21px] leading-snug text-ink">
                  “{o.best.hook || o.best.content.slice(0, 120)}”
                </blockquote>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-4 text-center">
                <Stat label="ER" value={formatER(o.best.er)} highlight />
                <Stat label="Impr." value={formatCount(o.best.metrics.impressions ?? 0)} />
                <Stat label="Comments" value={String(o.best.metrics.comments ?? "—")} />
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <Badge tone="sage">{hookLabel(o.best.hookCategory)} hook</Badge>
              </div>
            </div>
          ) : (
            <p className="px-6 pb-6 pt-4 text-[13px] text-muted">Add impressions to a post to see your best performer.</p>
          )}
        </Card>
      </div>
    </section>
  );
}

function Stat({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div>
      <div className={cn("text-[15px] font-semibold tabular-nums", highlight ? "text-primary" : "text-ink")}>{value}</div>
      <div className="text-[11px] text-muted">{label}</div>
    </div>
  );
}

export function SectionTitle({ id, title, description, action }: { id?: string; title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 id={id} tabIndex={id ? -1 : undefined} className="font-display text-[26px] leading-tight text-ink outline-none">
          {title}
        </h2>
        {description ? <p className="mt-0.5 text-[13.5px] text-muted">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

/* ── Hook intelligence ────────────────────────────────────── */

export function HookIntelligence({ posts }: { posts: PublishedPost[] }) {
  const ms = useMemo(() => measured(posts), [posts]);
  const overall = ms.length ? ms.reduce((a, p) => a + p.er, 0) / ms.length : 0;
  const groups = useMemo(() => new Map(byHook(ms).map((g) => [g.key, g])), [ms]);
  const ranked = HOOK_CATEGORIES.filter((h) => h.value !== "other" || groups.has("other")).sort(
    (a, b) => (groups.get(b.value)?.avgER ?? -1) - (groups.get(a.value)?.avgER ?? -1),
  );
  const topKey = ranked.find((h) => (groups.get(h.value)?.n ?? 0) >= 2 && (groups.get(h.value)?.avgER ?? 0) > 0)?.value;
  const maxER = Math.max(1, ...Array.from(groups.values()).map((g) => g.avgER));

  // A real hook from the user's own data for each category, if any.
  const exampleFor = (cat: string) =>
    [...ms].filter((p) => p.hookCategory === cat).sort((a, b) => b.er - a.er)[0]?.hook;

  return (
    <section aria-labelledby="hooks-h" className="space-y-4">
      <SectionTitle
        id="hooks-h"
        title="Hook intelligence"
        description="Which opening patterns earn the most engagement from your audience."
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {ranked.map((h) => {
          const g = groups.get(h.value);
          const top = h.value === topKey;
          const mine = exampleFor(h.value);
          const lift = g && overall ? g.avgER / overall - 1 : 0;
          return (
            <Card
              key={h.value}
              className={cn(
                "relative overflow-hidden p-5 transition-shadow hover:shadow-lift",
                !g && "bg-canvas/40",
                top && "border-primary/35 bg-[linear-gradient(180deg,#f3f7f1,#fffefa_60%)]",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <HookGlyph category={h.value} />
                  <h3 className="text-[14px] font-semibold text-ink">{h.label}</h3>
                </div>
                {top ? (
                  <Badge tone="green">
                    <Trophy className="size-3" /> Top
                  </Badge>
                ) : null}
              </div>
              <p className="mt-3 line-clamp-2 min-h-[2.6em] [overflow-wrap:anywhere] text-[13px] italic leading-snug text-ink-soft">
                {mine ? `“${mine}”` : h.example ? <span className="text-muted">e.g. “{h.example}”</span> : null}
              </p>
              {g ? (
                <>
                  <div className="mt-4 flex items-end justify-between">
                    <div>
                      <div className="font-display text-[30px] leading-none text-ink">{formatER(g.avgER)}</div>
                      <div className="mt-1 text-[11.5px] text-muted">avg engagement · n={g.n}</div>
                    </div>
                    {g.n >= 2 && Math.abs(lift) >= 0.05 ? (
                      <span
                        className={cn(
                          "inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11.5px] font-medium tabular-nums",
                          lift > 0 ? "bg-accent text-primary-deep" : "bg-danger-soft text-danger",
                        )}
                      >
                        {lift > 0 ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
                        {Math.round(Math.abs(lift) * 100)}% <span className="sr-only">{lift > 0 ? "above" : "below"}</span>
                        <span aria-hidden>vs avg</span>
                        <span className="sr-only">average</span>
                      </span>
                    ) : g.n < 2 ? (
                      <span className="text-[11px] text-faint">Too few posts</span>
                    ) : null}
                  </div>
                  <div className="mt-3 h-1.5 rounded-full bg-cream">
                    <div
                      className={cn("h-full rounded-full", top ? "bg-primary" : "bg-sage-soft")}
                      style={{ width: `${(g.avgER / maxER) * 100}%` }}
                    />
                  </div>
                </>
              ) : (
                <p className="mt-4 text-[12.5px] text-muted">No posts with this hook type yet.</p>
              )}
            </Card>
          );
        })}
      </div>
    </section>
  );
}

function HookGlyph({ category }: { category: string }) {
  const glyph: Record<string, string> = {
    curiosity: "?!",
    contrarian: "↯",
    personal: "I",
    question: "?",
    number: "#",
    story: "❝",
    other: "·",
  };
  return (
    <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-lg bg-accent-soft font-display text-[15px] text-primary">
      {glyph[category] ?? "·"}
    </span>
  );
}

/* ── Topic / format / style / timing ──────────────────────── */

export function Breakdowns({ posts }: { posts: PublishedPost[] }) {
  const ms = useMemo(() => measured(posts), [posts]);
  const overall = ms.length ? ms.reduce((a, p) => a + p.er, 0) / ms.length : null;
  const topics = useMemo(() => byTopic(ms).slice(0, 6), [ms]);
  const formats = useMemo(() => byFormat(ms), [ms]);
  const styles = useMemo(() => byStyle(ms), [ms]);
  const lengths = useMemo(() => byLength(ms), [ms]);
  const weekdays = useMemo(() => byWeekday(ms).filter((g) => g.n >= 2), [ms]);

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <BreakdownCard
        title="Topic intelligence"
        description="Topics generating the most engagement."
        groups={topics}
        overall={overall}
        empty="Add a topic when you log posts to compare them."
      />
      <BreakdownCard
        title="Format intelligence"
        description="Short vs long, stories vs bullets, threads, images."
        groups={formats}
        overall={overall}
      />
      <BreakdownCard
        title="Writing style intelligence"
        description="How each style — including your own Brand Voice — lands."
        groups={styles}
        overall={overall}
        empty="Styles are recorded automatically for posts you generate here."
      />
      <Card>
        <CardHeader title="Length & timing" description="Post length and publishing day." />
        <div className="space-y-5 px-5 pb-5 pt-5 sm:px-6">
          {lengths.length ? (
            <CompareBars
              rows={lengths.map((g) => ({ key: g.key, label: g.label, value: g.avgER, n: g.n }))}
              baseline={overall}
              format={formatER}
              minN={2}
            />
          ) : (
            <p className="text-[13px] text-muted">Add metrics to compare lengths.</p>
          )}
          <div className="border-t border-line pt-4">
            <p className="text-[12.5px] font-medium text-ink-soft">Strongest days</p>
            {weekdays.length ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {weekdays.slice(0, 3).map((g, i) => (
                  <Badge key={g.key} tone={i === 0 ? "green" : "neutral"}>
                    {g.label} · {formatER(g.avgER)} <span className="font-normal">n={g.n}</span>
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="mt-1 text-[12.5px] text-muted">Needs at least 2 posts on the same weekday.</p>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}

function BreakdownCard({
  title,
  description,
  groups,
  overall,
  empty = "Add metrics to your posts to compare.",
}: {
  title: string;
  description: string;
  groups: GroupStat[];
  overall: number | null;
  empty?: string;
}) {
  return (
    <Card>
      <CardHeader title={title} description={description} />
      <div className="px-5 pb-5 pt-5 sm:px-6">
        {groups.length ? (
          <CompareBars
            rows={groups.map((g) => ({
              key: g.key,
              label: g.label,
              value: g.avgER,
              n: g.n,
              note: g.n >= 2 && Math.abs(g.lift) >= 0.1 ? `${g.lift > 0 ? "+" : "−"}${Math.round(Math.abs(g.lift) * 100)}%` : undefined,
            }))}
            baseline={overall}
            format={formatER}
            minN={2}
          />
        ) : (
          <p className="text-[13px] text-muted">{empty}</p>
        )}
      </div>
    </Card>
  );
}
