/**
 * Content Performance Intelligence.
 *
 * Pure, deterministic analysis over the user's own PublishedPost records:
 * classification (hook category, format), aggregation by dimension, evidence-
 * backed insights and the compact PerformanceContext that personalises
 * generation. Nothing here invents data — every number traces back to
 * metrics the user logged (or, later, imported via an official API).
 */

import type {
  ContentFormat,
  HookCategory,
  PerformanceContext,
  PostMetrics,
  PublishedPost,
  TargetPlatform,
  WritingStyle,
} from "./types";
import { FORMATS, HOOK_CATEGORIES, STYLES } from "./options";

/* ── Thresholds ───────────────────────────────────────────── */

/** Posts with impressions required before context is sent to generation. */
export const CONTEXT_MIN_POSTS = 5;
/** Posts with impressions required before insights are produced. */
export const INSIGHT_MIN_POSTS = 6;
/** Minimum posts in a group for it to back an insight. */
export const INSIGHT_MIN_GROUP = 3;

/* ── Classification ───────────────────────────────────────── */

const QUESTION_RE = /\?\s*$|^(what|why|how|when|who|which|would|could|should|do|does|did|is|are|have|has|can)\b[^.!]*\?/i;
const NUMBER_RE = /^\s*(\$|€|£)?\d[\d,.]*\s*(%|k|m|x|×|\+)?\b|^\s*(one|two|three|four|five|six|seven|eight|nine|ten|\d+)\s+(years?|months?|weeks?|days?|hours?|minutes?|customers?|followers?|posts?|ways?|things?|lessons?|mistakes?|rules?|habits?|steps?)\b/i;
const CONTRARIAN_RE =
  /\b(stop|isn['’]t|aren['’]t|don['’]t need|not\b|never|myth|wrong|overrated|unpopular opinion|hot take|nobody tells you|lie|is dead|forget)\b/i;
const STORY_RE =
  /^(it was|last (year|month|week|night|summer|winter)|in 20\d\d|years ago|\d{1,2}(:\d\d)?\s?(a\.?m\.?|p\.?m\.?)|yesterday|this morning|on (monday|tuesday|wednesday|thursday|friday|saturday|sunday)|the day|when i was)\b/i;
const PERSONAL_RE =
  /^(i|i['’]ve|i['’]d|my|we|we['’]ve|our)\b[^.?!]*\b(\w+ed|spent|lost|built|made|took|got|went|quit|left|wrote|grew|sold|became|learned|learnt|failed|thought|had|was|were)\b/i;
const CURIOSITY_RE =
  /\b(the one|here['’]s (why|what|how)|secret|nobody|no one|the real reason|what happened|surprising|turns out|the truth)\b|:\s*\S|\.\.\.|…$/i;

/** Heuristic hook classifier. Order matters: the most distinctive signal wins. */
export function classifyHook(hook: string): HookCategory {
  const h = (hook || "").trim().split("\n")[0]?.trim() ?? "";
  if (!h) return "other";
  if (QUESTION_RE.test(h)) return "question";
  if (STORY_RE.test(h)) return "story";
  if (NUMBER_RE.test(h)) return "number";
  if (PERSONAL_RE.test(h)) return "personal";
  if (CONTRARIAN_RE.test(h)) return "contrarian";
  if (CURIOSITY_RE.test(h)) return "curiosity";
  // Weaker personal signal: starts with first person at all.
  if (/^(i|my|we|our)\b/i.test(h)) return "personal";
  return "other";
}

/** Infers a coarse content format from the post itself. */
export function inferFormat(
  platform: TargetPlatform,
  content: string,
  hasImage: boolean,
  isThread?: boolean,
): ContentFormat {
  const text = content.trim();
  if (platform === "x" && (isThread || /\n\s*\n\s*(\d+\/|\d+\.)\s/.test(text) || /\(\d+\/\d+\)/.test(text))) {
    return "thread";
  }
  if (hasImage) return "image";
  const lines = text.split("\n");
  const bulletLines = lines.filter((l) => /^\s*(→|•|-|–|\*|\d+[.)])\s+/.test(l)).length;
  if (bulletLines >= 3) return "bullets";
  const firstPerson = (text.match(/\b(I|my|me|I['’]m|I['’]ve)\b/g) ?? []).length;
  const words = text.split(/\s+/).filter(Boolean).length;
  if (words < 90) return "short";
  if (/\b(how to|here['’]s how|step \d|framework|lesson|tips?|guide|playbook)\b/i.test(text) && firstPerson < 4) {
    return "educational";
  }
  if (firstPerson >= 4) return words > 220 ? "long-story" : "personal-story";
  return words > 220 ? "long-story" : "educational";
}

/** (likes + comments + shares + clicks) / impressions, as a percentage. */
export function engagementRate(m: PostMetrics): number | null {
  if (!m.impressions || m.impressions <= 0) return null;
  const interactions = (m.likes ?? 0) + (m.comments ?? 0) + (m.shares ?? 0) + (m.clicks ?? 0);
  return (interactions / m.impressions) * 100;
}

/* ── Measured posts ───────────────────────────────────────── */

export type MeasuredPost = PublishedPost & { er: number };

export function measured(posts: PublishedPost[]): MeasuredPost[] {
  const out: MeasuredPost[] = [];
  for (const p of posts) {
    const er = engagementRate(p.metrics);
    if (er !== null) out.push({ ...p, er });
  }
  return out;
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export function formatER(v: number): string {
  return `${v.toFixed(1)}%`;
}

export function formatCount(v: number): string {
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 10_000) return `${Math.round(v / 1000)}k`;
  if (v >= 1000) return `${(v / 1000).toFixed(1)}k`;
  return String(Math.round(v));
}

/* ── Labels ───────────────────────────────────────────────── */

export function hookLabel(c: HookCategory): string {
  return HOOK_CATEGORIES.find((h) => h.value === c)?.label ?? "Other";
}
export function formatLabel(f: ContentFormat): string {
  return FORMATS.find((x) => x.value === f)?.label ?? f;
}
export function styleLabel(s: WritingStyle | "unknown"): string {
  if (s === "unknown") return "Untracked";
  return STYLES.find((x) => x.value === s)?.label ?? s;
}
export function platformLabel(p: TargetPlatform): string {
  return p === "linkedin" ? "LinkedIn" : "X";
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/* ── Aggregation ──────────────────────────────────────────── */

export type Dimension = "hook" | "topic" | "format" | "style" | "platform" | "weekday" | "length";

export type GroupStat = {
  dimension: Dimension;
  key: string;
  label: string;
  /** Posts with metrics in the group */
  n: number;
  avgER: number;
  avgImpressions: number;
  avgComments: number;
  totalImpressions: number;
  /** avgER relative to the overall average (0.25 = 25% above) */
  lift: number;
};

type KeyFn = (p: MeasuredPost) => { key: string; label: string } | null;

function group(dimension: Dimension, posts: MeasuredPost[], keyFn: KeyFn): GroupStat[] {
  const overallER = mean(posts.map((p) => p.er));
  const buckets = new Map<string, { label: string; items: MeasuredPost[] }>();
  for (const p of posts) {
    const k = keyFn(p);
    if (!k) continue;
    const b = buckets.get(k.key) ?? { label: k.label, items: [] };
    b.items.push(p);
    buckets.set(k.key, b);
  }
  return Array.from(buckets.entries())
    .map(([key, { label, items }]) => {
      const avgER = mean(items.map((i) => i.er));
      const imps = items.map((i) => i.metrics.impressions ?? 0);
      return {
        dimension,
        key,
        label,
        n: items.length,
        avgER,
        avgImpressions: mean(imps),
        avgComments: mean(items.map((i) => i.metrics.comments ?? 0)),
        totalImpressions: imps.reduce((a, b) => a + b, 0),
        lift: overallER > 0 ? avgER / overallER - 1 : 0,
      };
    })
    .sort((a, b) => b.avgER - a.avgER);
}

export function lengthBucket(content: string): { key: string; label: string } {
  const len = content.trim().length;
  if (len < 600) return { key: "short", label: "Under 600 characters" };
  if (len < 1300) return { key: "medium", label: "600–1,300 characters" };
  return { key: "long", label: "Over 1,300 characters" };
}

export const byHook = (ps: MeasuredPost[]) =>
  group("hook", ps, (p) => ({ key: p.hookCategory, label: hookLabel(p.hookCategory) }));
export const byTopic = (ps: MeasuredPost[]) =>
  group("topic", ps, (p) => {
    const t = p.topic.trim();
    return t ? { key: t.toLowerCase(), label: t } : null;
  });
export const byFormat = (ps: MeasuredPost[]) =>
  group("format", ps, (p) => ({ key: p.format, label: formatLabel(p.format) }));
export const byStyle = (ps: MeasuredPost[]) =>
  group("style", ps, (p) => (p.style === "unknown" ? null : { key: p.style, label: styleLabel(p.style) }));
export const byPlatform = (ps: MeasuredPost[]) =>
  group("platform", ps, (p) => ({ key: p.platform, label: platformLabel(p.platform) }));
export const byWeekday = (ps: MeasuredPost[]) =>
  group("weekday", ps, (p) => {
    const d = new Date(p.publishedAt).getDay();
    return { key: String(d), label: WEEKDAYS[d] };
  });
export const byLength = (ps: MeasuredPost[]) => group("length", ps, (p) => lengthBucket(p.content));

/* ── Overview + trend ─────────────────────────────────────── */

export type Overview = {
  totalPosts: number;
  measuredPosts: number;
  totalImpressions: number;
  avgER: number | null;
  best: MeasuredPost | null;
  bestPlatform: GroupStat | null;
};

export function overview(posts: PublishedPost[]): Overview {
  const ms = measured(posts);
  const platforms = byPlatform(ms);
  return {
    totalPosts: posts.length,
    measuredPosts: ms.length,
    totalImpressions: ms.reduce((a, p) => a + (p.metrics.impressions ?? 0), 0),
    avgER: ms.length ? mean(ms.map((p) => p.er)) : null,
    best: ms.length ? [...ms].sort((a, b) => b.er - a.er)[0] : null,
    bestPlatform: platforms.length > 1 ? platforms[0] : (platforms[0] ?? null),
  };
}

export type TrendPoint = { weekStart: string; label: string; impressions: number; avgER: number | null; n: number };

/** Weekly impressions + engagement, oldest → newest, gap weeks included. */
export function weeklyTrend(posts: PublishedPost[]): TrendPoint[] {
  const ms = measured(posts);
  if (!ms.length) return [];
  const weekStart = (iso: string) => {
    const d = new Date(iso);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // Monday
    return d;
  };
  const map = new Map<number, MeasuredPost[]>();
  for (const p of ms) {
    const k = weekStart(p.publishedAt).getTime();
    map.set(k, [...(map.get(k) ?? []), p]);
  }
  const keys = Array.from(map.keys()).sort((a, b) => a - b);
  const last = keys[keys.length - 1];
  const out: TrendPoint[] = [];
  // Two years at most, counted back from the latest week.
  const start = new Date(last);
  start.setDate(start.getDate() - 103 * 7);
  // Step with setDate so DST transitions don't drift off Monday midnight.
  for (const d = new Date(Math.max(keys[0], start.getTime())); d.getTime() <= last; d.setDate(d.getDate() + 7)) {
    const items = map.get(d.getTime()) ?? [];
    out.push({
      weekStart: d.toISOString(),
      label: d.toLocaleDateString(undefined, { month: "short", day: "numeric" }),
      impressions: items.reduce((a, p) => a + (p.metrics.impressions ?? 0), 0),
      avgER: items.length ? mean(items.map((p) => p.er)) : null,
      n: items.length,
    });
  }
  return out;
}

/* ── Insights ─────────────────────────────────────────────── */

export type Confidence = "low" | "medium" | "high";

export type Insight = {
  id: string;
  kind: Dimension | "comments";
  text: string;
  evidence: string;
  sampleSize: number;
  confidence: Confidence;
};

function confidenceFor(minN: number, lift: number): Confidence {
  const l = Math.abs(lift);
  if (minN >= 8 && l >= 0.3) return "high";
  if (minN >= 5 && l >= 0.2) return "medium";
  return "low";
}

function restStats(all: MeasuredPost[], inGroup: (p: MeasuredPost) => boolean) {
  const rest = all.filter((p) => !inGroup(p));
  return { n: rest.length, avgER: mean(rest.map((p) => p.er)) };
}

const TEMPLATES: Record<Dimension, (label: string) => string> = {
  hook: (l) => `${l} hooks tend to outperform your other openings in your data so far.`,
  topic: (l) => `Posts about “${l}” have drawn more engagement than your other topics so far.`,
  format: (l) => `${l} posts have tended to earn higher engagement than your other formats.`,
  style: (l) => `Posts written in ${l} have tended to engage your audience more than your other styles.`,
  platform: (l) => `Your posts on ${l} have engaged better than on your other platform so far.`,
  weekday: (l) => `Posts published on ${l}s have performed better in your available history.`,
  length: (l) => `Your audience appears more responsive to posts ${l.toLowerCase()}.`,
};

const UNDER: Partial<Record<Dimension, (label: string) => string>> = {
  hook: (l) => `${l} hooks have underperformed your other openings so far.`,
  format: (l) => `${l} posts have trailed your other formats so far.`,
  style: (l) => `Posts written in ${l} have trailed your other styles so far.`,
};

/** Deterministic, evidence-backed insights. Empty until there is enough data. */
export function generateInsights(posts: PublishedPost[]): Insight[] {
  const ms = measured(posts);
  if (ms.length < INSIGHT_MIN_POSTS) return [];
  const out: (Insight & { score: number })[] = [];

  const dims: [Dimension, GroupStat[], (p: MeasuredPost, key: string) => boolean][] = [
    ["hook", byHook(ms), (p, k) => p.hookCategory === k],
    ["topic", byTopic(ms), (p, k) => p.topic.trim().toLowerCase() === k],
    ["format", byFormat(ms), (p, k) => p.format === k],
    ["style", byStyle(ms), (p, k) => p.style === k],
    ["platform", byPlatform(ms), (p, k) => p.platform === k],
    ["weekday", byWeekday(ms), (p, k) => String(new Date(p.publishedAt).getDay()) === k],
    ["length", byLength(ms), (p, k) => lengthBucket(p.content).key === k],
  ];

  for (const [dim, groups, match] of dims) {
    const eligible = groups.filter((g) => g.n >= INSIGHT_MIN_GROUP && g.key !== "other");
    if (eligible.length === 0) continue;

    const best = eligible[0];
    const rest = restStats(ms, (p) => match(p, best.key));
    if (rest.n >= INSIGHT_MIN_GROUP && rest.avgER > 0) {
      const lift = best.avgER / rest.avgER - 1;
      if (lift >= 0.15) {
        out.push({
          id: `${dim}-best-${best.key}`,
          kind: dim,
          text: TEMPLATES[dim](best.label),
          evidence: `${formatER(best.avgER)} avg engagement across ${best.n} posts vs ${formatER(rest.avgER)} across ${rest.n} others`,
          sampleSize: best.n + rest.n,
          confidence: confidenceFor(Math.min(best.n, rest.n), lift),
          score: lift * Math.min(best.n, rest.n),
        });
      }
    }

    const under = UNDER[dim];
    const worst = eligible[eligible.length - 1];
    if (under && eligible.length > 1 && worst.key !== best.key) {
      const r = restStats(ms, (p) => match(p, worst.key));
      if (r.n >= INSIGHT_MIN_GROUP && r.avgER > 0) {
        const lift = worst.avgER / r.avgER - 1;
        if (lift <= -0.25) {
          out.push({
            id: `${dim}-worst-${worst.key}`,
            kind: dim,
            text: under(worst.label),
            evidence: `${formatER(worst.avgER)} avg engagement across ${worst.n} posts vs ${formatER(r.avgER)} across ${r.n} others`,
            sampleSize: worst.n + r.n,
            confidence: confidenceFor(Math.min(worst.n, r.n), lift),
            score: Math.abs(lift) * Math.min(worst.n, r.n) * 0.8,
          });
        }
      }
    }
  }

  // Conversation-starters: which format/style draws comments (not just likes).
  for (const [dim, groups] of [
    ["format", byFormat(ms)],
    ["style", byStyle(ms)],
  ] as const) {
    const eligible = groups.filter((g) => g.n >= INSIGHT_MIN_GROUP).sort((a, b) => b.avgComments - a.avgComments);
    if (eligible.length < 2) continue;
    const top = eligible[0];
    const low = eligible[eligible.length - 1];
    if (low.avgComments > 0 && top.avgComments / low.avgComments >= 1.4) {
      const lift = top.avgComments / low.avgComments - 1;
      out.push({
        id: `comments-${dim}-${top.key}`,
        kind: "comments",
        text:
          dim === "style"
            ? `Posts written in ${top.label} tend to receive more comments than posts written in ${low.label}.`
            : `Your ${top.label.toLowerCase()} posts tend to receive more comments than your ${low.label.toLowerCase()} posts.`,
        evidence: `${top.avgComments.toFixed(1)} comments per post (n=${top.n}) vs ${low.avgComments.toFixed(1)} (n=${low.n})`,
        sampleSize: top.n + low.n,
        confidence: confidenceFor(Math.min(top.n, low.n), lift),
        score: lift * Math.min(top.n, low.n) * 0.7,
      });
    }
  }

  const rank = { high: 3, medium: 2, low: 1 };
  return out
    .sort((a, b) => rank[b.confidence] - rank[a.confidence] || b.score - a.score)
    .slice(0, 6)
    .map(({ score, ...i }) => (void score, i));
}

/** How close the user is to unlocking insights / personalised generation. */
export function dataProgress(posts: PublishedPost[]) {
  const n = measured(posts).length;
  return {
    measured: n,
    insightsNeeded: Math.max(0, INSIGHT_MIN_POSTS - n),
    contextNeeded: Math.max(0, CONTEXT_MIN_POSTS - n),
  };
}

/* ── Generation context ───────────────────────────────────── */

export function buildPerformanceContext(posts: PublishedPost[]): PerformanceContext | null {
  const ms = measured(posts);
  if (ms.length < CONTEXT_MIN_POSTS) return null;
  const overallER = mean(ms.map((p) => p.er));
  const strong = (gs: GroupStat[]) => gs.filter((g) => g.n >= 2 && g.key !== "other" && g.avgER >= overallER * 1.1);
  const obs = (gs: GroupStat[], noun: string) =>
    gs.map((g) => `${g.label} ${noun}: ${formatER(g.avgER)} avg ER (n=${g.n}) vs ${formatER(overallER)} overall (n=${ms.length})`);

  const hooks = strong(byHook(ms));
  const styles = strong(byStyle(ms));
  const formats = strong(byFormat(ms));
  const topics = strong(byTopic(ms));
  const lengths = strong(byLength(ms));

  const observations = [
    ...obs(hooks.slice(0, 2), "hooks"),
    ...obs(formats.slice(0, 1), "posts"),
    ...obs(styles.slice(0, 1), "style"),
    ...obs(topics.slice(0, 1), "topic"),
    ...lengths.slice(0, 1).map(
      (g) => `Posts ${g.label.toLowerCase()}: ${formatER(g.avgER)} avg ER (n=${g.n}) vs ${formatER(overallER)} overall`,
    ),
  ].slice(0, 6);

  return {
    sampleSize: ms.length,
    bestHookCategories: hooks.slice(0, 3).map((g) => g.label),
    bestStyles: styles.slice(0, 3).map((g) => g.label),
    bestFormats: formats.slice(0, 3).map((g) => g.label),
    bestTopics: topics.slice(0, 3).map((g) => g.label),
    topHooks: [...ms]
      .sort((a, b) => b.er - a.er)
      .slice(0, 3)
      .map((p) => p.hook.slice(0, 280))
      .filter(Boolean),
    observations,
  };
}

/* ── Aggregates for the optional AI layer (no raw post text) ─ */

export type AggregateGroup = { dimension: Dimension; label: string; n: number; avgER: number; avgComments: number };
export type AggregatePayload = {
  totals: { posts: number; measuredPosts: number; avgER: number; totalImpressions: number };
  groups: AggregateGroup[];
};

export function aggregateForAI(posts: PublishedPost[]): AggregatePayload {
  const ms = measured(posts);
  const o = overview(posts);
  const pick = (gs: GroupStat[]) =>
    gs.map((g) => ({
      dimension: g.dimension,
      label: g.label.slice(0, 80),
      n: g.n,
      avgER: Math.round(g.avgER * 100) / 100,
      avgComments: Math.round(g.avgComments * 10) / 10,
    }));
  return {
    totals: {
      posts: o.totalPosts,
      measuredPosts: o.measuredPosts,
      avgER: Math.round((o.avgER ?? 0) * 100) / 100,
      totalImpressions: o.totalImpressions,
    },
    groups: [
      ...pick(byHook(ms)),
      ...pick(byTopic(ms)).slice(0, 10),
      ...pick(byFormat(ms)),
      ...pick(byStyle(ms)),
      ...pick(byPlatform(ms)),
      ...pick(byWeekday(ms)),
      ...pick(byLength(ms)),
    ].slice(0, 60),
  };
}
