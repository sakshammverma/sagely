"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useSyncExternalStore } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  Fingerprint,
  LineChart,
  Plus,
  Sparkles,
  Wand2,
} from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { useUpgrade } from "@/components/app/upgrade";
import { Button, LinkButton } from "@/components/ui/button";
import { Badge, Card, CardHeader, EmptyState, Progress, Skeleton } from "@/components/ui/primitives";
import { SourceIcon, TargetIcon, sourceLabel } from "@/components/ui/platform-icons";
import { SourceThumb } from "@/components/dashboard/source-thumb";
import { FeedSnapshot } from "@/components/dashboard/feed-snapshot";
import { compactNumber } from "@/components/dashboard/helpers";
import { useWorkspacePending } from "@/components/dashboard/use-workspace-pending";
import { engagementRate } from "@/lib/intelligence";
import { describeSource, detectSource } from "@/lib/platforms";
import { getPlan } from "@/lib/plans";
import { useActiveProfile, useHydrated, useWorkspace } from "@/lib/store";
import type { SourcePlatform } from "@/lib/types";
import { cn, formatRelative } from "@/lib/utils";

/** Current time rounded to the minute — stable across renders within a minute. */
const noopSubscribe = () => () => {};
function useNowMinute() {
  return useSyncExternalStore(
    noopSubscribe,
    () => Math.floor(Date.now() / 60000) * 60000,
    () => 0,
  );
}

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return "Working late";
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

export default function HomePage() {
  const ws = useWorkspace();
  const hydrated = useHydrated();
  const name = ws.profile.name.trim().split(" ")[0];

  return (
    <>
      <PageHeader
        eyebrow={
          <span className="text-[12.5px] font-medium text-muted">
            {hydrated
              ? new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })
              : " "}
          </span>
        }
        title={
          hydrated ? (
            <>
              {greeting()}
              {name ? <span className="italic text-wine">, {name}</span> : null}.
            </>
          ) : (
            <span className="opacity-0">Welcome</span>
          )
        }
        description="Turn your next video into a week of posts that sound like you."
        actions={
          <LinkButton href="/app/create" leading={<Plus className="size-4" />}>
            New repurpose
          </LinkButton>
        }
      />

      <QuickRepurpose />

      <FeedSnapshot />

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <RecentCreations />
        </div>
        <div className="space-y-6">
          <UsageCard />
          <BrandDnaCard />
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 pb-10 lg:grid-cols-2">
        <UpcomingCard />
        <PerformanceCard />
      </div>
    </>
  );
}

/* ── Quick action ─────────────────────────────────────────── */

function QuickRepurpose() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const detected = useMemo(() => detectSource(url), [url]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    router.push(`/app/create?url=${encodeURIComponent(url.trim())}`);
  };

  return (
    <Card className="relative animate-fade-up overflow-hidden border-primary/15 bg-primary text-[#f4f1e8] shadow-lift">
      <div className="paper pointer-events-none absolute inset-0 opacity-[0.18]" aria-hidden />
      <div
        className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-sage/30 blur-3xl"
        aria-hidden
      />
      <div className="relative grid gap-6 p-6 sm:p-8 lg:grid-cols-[1fr_1.25fr] lg:items-center">
        <div>
          <p className="inline-flex items-center gap-2 text-[12px] font-medium uppercase tracking-[0.16em] text-sage-soft">
            <Wand2 className="size-3.5" /> Quick action
          </p>
          <h2 className="mt-2 font-display text-[30px] leading-[1.08] sm:text-[34px]">Repurpose a video</h2>
          <p className="mt-2 max-w-sm text-[14px] leading-relaxed text-[#dce6d8]/85">
            Paste a YouTube or Instagram Reel link. We’ll pull what’s available and draft LinkedIn and X posts.
          </p>
        </div>
        <form onSubmit={submit} className="w-full">
          <div className="flex flex-col gap-2 rounded-2xl bg-surface p-2 shadow-float focus-within:ring-4 focus-within:ring-sage-soft/60 sm:flex-row">
            <div className="flex min-w-0 flex-1 items-center gap-2.5 px-2.5">
              {detected ? (
                <SourceIcon platform={detected.platform} className="size-[18px] shrink-0" />
              ) : (
                <Sparkles className="size-[18px] shrink-0 text-sage" />
              )}
              <input
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://youtube.com/watch?v=…"
                aria-label="Video URL"
                className="h-11 min-w-0 flex-1 bg-transparent text-[14.5px] text-ink placeholder:text-faint focus:outline-none"
              />
            </div>
            <Button type="submit" size="lg" className="rounded-xl" disabled={!url.trim()} trailing={<ArrowRight className="size-4" />}>
              Repurpose
            </Button>
          </div>
          <div className="mt-3 flex min-h-5 flex-wrap items-center justify-between gap-2 px-1 text-[12.5px]">
            <span role="status" className="text-[#dce6d8]/80">
              {detected
                ? detected.supported
                  ? `Detected: ${describeSource(detected)}`
                  : unsupportedHint(detected.platform)
                : "Works with YouTube videos, Shorts and Instagram Reels"}
            </span>
            <Link
              href="/app/create?sample=founder"
              className="-my-1.5 inline-flex items-center gap-1 py-1.5 font-medium text-surface underline-offset-4 hover:underline"
            >
              No link handy? Try a sample <ArrowUpRight className="size-3.5" />
            </Link>
          </div>
        </form>
      </div>
    </Card>
  );
}

function unsupportedHint(platform: SourcePlatform) {
  if (platform === "youtube") return "That isn’t a link to a YouTube video or Short";
  if (platform === "instagram") return "That isn’t a link to an Instagram Reel or post";
  if (platform === "unknown") return "Only YouTube and Instagram links work here";
  return `${sourceLabel(platform)} links aren’t supported yet`;
}

/* ── Recent creations ─────────────────────────────────────── */

function RecentCreations() {
  const ws = useWorkspace();
  const pending = useWorkspacePending();
  const recent = ws.creations.slice(0, 5);

  return (
    <Card className="h-full">
      <CardHeader
        as="h2"
        title="Recent creations"
        description="Your latest repurposed videos"
        action={
          recent.length ? (
            <LinkButton href="/app/library" variant="ghost" size="sm" trailing={<ArrowRight className="size-3.5" />}>
              Post Library
            </LinkButton>
          ) : null
        }
      />
      <div className="px-3 pb-3 pt-3 sm:px-4 sm:pb-4">
        {pending && recent.length === 0 ? (
          <div className="space-y-2 p-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="h-12 w-[68px] rounded-xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-3/4" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
              </div>
            ))}
          </div>
        ) : recent.length === 0 ? (
          <EmptyState
            as="h3"
            icon={<Sparkles className="size-5" />}
            title="Nothing here yet"
            description="Your first repurposed video will show up here, with every post variation saved automatically."
            action={
              <LinkButton href="/app/create?sample=founder" variant="secondary" size="sm">
                Start with a sample
              </LinkButton>
            }
          />
        ) : (
          <ul className="divide-y divide-line/70">
            {recent.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/app/library/${c.id}`}
                  className="group flex items-center gap-3.5 rounded-xl px-2 py-3 transition hover:bg-canvas"
                >
                  <SourceThumb creation={c} className="h-12 w-[68px] shrink-0" showCaption={false} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-medium text-ink">{c.title}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-muted">
                      <span>{formatRelative(c.createdAt)}</span>
                      <span aria-hidden>·</span>
                      <span className="inline-flex items-center gap-1">
                        {c.result.linkedin.length > 0 ? <TargetIcon platform="linkedin" className="size-3" /> : null}
                        {c.result.x.length > 0 ? <TargetIcon platform="x" className="size-3" /> : null}
                        {c.result.linkedin.length + c.result.x.length} drafts
                      </span>
                      {c.isSample ? <Badge tone="warn">Sample</Badge> : null}
                      {c.profileId ? <Badge tone="green">Brand voice</Badge> : null}
                    </div>
                  </div>
                  <ArrowRight className="size-4 shrink-0 text-faint transition group-hover:translate-x-0.5 group-hover:text-ink" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}

/* ── Usage ────────────────────────────────────────────────── */

function UsageCard() {
  const ws = useWorkspace();
  const hydrated = useHydrated();
  const { open } = useUpgrade();
  const plan = getPlan(ws.plan);
  const used = hydrated ? ws.usage.generations : 0;
  const pct = (used / plan.generationsPerMonth) * 100;
  const resetDate = new Date();
  resetDate.setMonth(resetDate.getMonth() + 1, 1);

  return (
    <Card>
      <CardHeader
        as="h2"
        title="Monthly usage"
        description={hydrated ? `Resets ${resetDate.toLocaleDateString(undefined, { month: "short", day: "numeric" })}` : " "}
        action={<Badge tone={plan.id === "free" ? "neutral" : "green"}>{plan.name}</Badge>}
      />
      <div className="px-5 pb-5 pt-4 sm:px-6 sm:pb-6">
        <div className="flex items-baseline gap-1.5">
          <span className="font-display text-[40px] leading-none tabular-nums">{used}</span>
          <span className="text-[13px] text-muted">/ {plan.generationsPerMonth} repurposes</span>
        </div>
        <Progress label="Repurposes used this month" value={pct} tone={pct > 80 ? "warn" : "primary"} className="mt-3" />
        {plan.id === "free" ? (
          <button
            type="button"
            onClick={() => open("Pro gives you 150 repurposes a month, Brand DNA in every post and performance insights.")}
            className="-mb-1.5 mt-2.5 inline-flex items-center gap-1 py-1.5 text-[13px] font-medium text-primary underline-offset-4 hover:underline"
          >
            Need more? See Pro <ArrowRight className="size-3.5" />
          </button>
        ) : (
          <p className="mt-4 text-[12.5px] text-muted">
            {Math.max(0, plan.generationsPerMonth - used)} remaining this month.
          </p>
        )}
      </div>
    </Card>
  );
}

/* ── Brand DNA status ─────────────────────────────────────── */

function BrandDnaCard() {
  const profile = useActiveProfile();
  const hydrated = useHydrated();
  const ready = !!profile?.dna;
  const newSamples = profile ? profile.samples.length - profile.samplesAtAnalysis : 0;

  return (
    <Card className="overflow-hidden">
      <div className="flex items-start gap-3.5 p-5 sm:p-6">
        <div
          className={cn(
            "grid size-11 shrink-0 place-items-center rounded-2xl",
            ready ? "bg-primary text-accent" : "bg-accent text-primary",
          )}
        >
          <Fingerprint className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h2 className="text-[15px] font-semibold">Brand DNA</h2>
            {hydrated ? (
              ready ? (
                <Badge tone="green" dot>
                  Active
                </Badge>
              ) : (
                <Badge tone="neutral">Not set up</Badge>
              )
            ) : null}
          </div>
          {!hydrated ? (
            <Skeleton className="mt-2 h-3.5 w-4/5" />
          ) : ready && profile?.dna ? (
            <>
              <p className="mt-1 font-display text-[19px] italic leading-snug text-wine">{profile.dna.personality}</p>
              <p className="mt-1 text-[12.5px] text-muted">
                {profile.name} · {profile.samples.length} sample{profile.samples.length === 1 ? "" : "s"} · v
                {profile.dnaVersion}
                {newSamples > 0 ? ` · ${newSamples} new since last analysis` : ""}
              </p>
            </>
          ) : (
            <p className="mt-1 text-[13px] leading-relaxed text-muted">
              Add a few of your past posts so every draft sounds like you, not like generic AI.
              {profile && profile.samples.length > 0 ? ` ${profile.samples.length} sample${profile.samples.length === 1 ? "" : "s"} added so far.` : ""}
            </p>
          )}
        </div>
      </div>
      <div className="border-t border-line bg-canvas/60 px-5 py-1.5 sm:px-6">
        <Link
          href="/app/brand-dna"
          className="inline-flex items-center gap-1 py-1.5 text-[13px] font-medium text-primary underline-offset-4 hover:underline"
        >
          {ready ? "Open Brand DNA" : "Build my Brand DNA"} <ArrowRight className="size-3.5" />
        </Link>
      </div>
    </Card>
  );
}

/* ── Upcoming planned posts ───────────────────────────────── */

function UpcomingCard() {
  const ws = useWorkspace();
  const pending = useWorkspacePending();
  const now = useNowMinute();
  const upcoming = useMemo(() => {
    return [...ws.planned]
      .filter((p) => new Date(p.date).getTime() >= now - 60 * 60 * 1000)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 4);
  }, [ws.planned, now]);

  return (
    <Card>
      <CardHeader
        as="h2"
        title="Coming up"
        description="Posts you’ve planned"
        action={
          <LinkButton href="/app/calendar" variant="ghost" size="sm" trailing={<ArrowRight className="size-3.5" />}>
            Calendar
          </LinkButton>
        }
      />
      <div className="px-3 pb-3 pt-3 sm:px-4 sm:pb-4">
        {pending && upcoming.length === 0 ? (
          <Skeleton className="m-2 h-16" />
        ) : upcoming.length === 0 ? (
          <EmptyState
            as="h3"
            icon={<CalendarClock className="size-5" />}
            title="No posts planned"
            description="Plan when each draft goes out. You’ll publish manually until direct publishing launches."
          />
        ) : (
          <ul className="space-y-1">
            {upcoming.map((p) => {
              const d = new Date(p.date);
              return (
                <li key={p.id} className="flex items-start gap-3.5 rounded-xl px-2 py-2.5">
                  <div className="w-12 shrink-0 rounded-xl border border-line bg-canvas py-1.5 text-center">
                    <div className="text-[10px] font-medium uppercase tracking-wide text-muted">
                      {d.toLocaleDateString(undefined, { month: "short" })}
                    </div>
                    <div className="font-display text-[20px] leading-none">{d.getDate()}</div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-[12px] text-muted">
                      <TargetIcon platform={p.platform} className="size-3" />
                      {d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}
                    </div>
                    <p className="mt-0.5 line-clamp-2 break-words text-[13.5px] leading-snug text-ink">{p.text}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Card>
  );
}

/* ── Performance overview ─────────────────────────────────── */

function PerformanceCard() {
  const ws = useWorkspace();
  const pending = useWorkspacePending();

  const stats = useMemo(() => {
    const posts = ws.published;
    const impressions = posts.reduce((a, p) => a + (p.metrics.impressions ?? 0), 0);
    const rates = posts.map((p) => engagementRate(p.metrics)).filter((r): r is number => r !== null);
    const avg = rates.length ? rates.reduce((a, b) => a + b, 0) / rates.length : null;
    const best = [...posts]
      .map((p) => ({ p, r: engagementRate(p.metrics) }))
      .filter((x) => x.r !== null)
      .sort((a, b) => (b.r ?? 0) - (a.r ?? 0))[0];
    return { count: posts.length, impressions, avg, best, measured: rates.length };
  }, [ws.published]);

  return (
    <Card>
      <CardHeader
        as="h2"
        title="Performance"
        description="From posts you’ve logged as published"
        action={
          <LinkButton href="/app/performance" variant="ghost" size="sm" trailing={<ArrowRight className="size-3.5" />}>
            Insights
          </LinkButton>
        }
      />
      <div className="px-5 pb-5 pt-4 sm:px-6 sm:pb-6">
        {pending && stats.count === 0 ? (
          <Skeleton className="h-20" />
        ) : stats.count === 0 ? (
          <div className="rounded-2xl border border-dashed border-line-strong bg-canvas/60 p-5">
            <div className="flex items-start gap-3">
              <LineChart className="mt-0.5 size-5 shrink-0 text-sage" />
              <div>
                <p className="text-[14px] font-medium">Start your learning loop</p>
                <p className="mt-1 text-[13px] leading-relaxed text-muted">
                  After you publish a draft, log it and add its numbers from LinkedIn or X. Sagely learns which hooks,
                  topics and styles work for <em>your</em> audience — no fabricated stats.
                </p>
                <LinkButton href="/app/performance" variant="secondary" size="sm" className="mt-3">
                  Log a published post
                </LinkButton>
              </div>
            </div>
          </div>
        ) : (
          <>
            <dl className="grid grid-cols-3 gap-3">
              <Stat label="Posts tracked" value={String(stats.count)} />
              <Stat label="Impressions" value={stats.impressions ? compactNumber(stats.impressions) : "—"} />
              <Stat label="Avg. engagement" value={stats.avg !== null ? `${(stats.avg * 100).toFixed(1)}%` : "—"} />
            </dl>
            {stats.best ? (
              <div className="mt-4 rounded-xl border border-line bg-canvas/70 p-3.5">
                <div className="flex items-center gap-2 text-[11.5px] font-medium uppercase tracking-[0.1em] text-muted">
                  <TargetIcon platform={stats.best.p.platform} className="size-3" /> Best post so far
                </div>
                <p className="mt-1.5 line-clamp-2 break-words text-[13.5px] leading-snug">{stats.best.p.hook || stats.best.p.content}</p>
                <p className="mt-1 text-[12px] text-primary">
                  {((stats.best.r ?? 0) * 100).toFixed(1)}% engagement
                </p>
              </div>
            ) : null}
            {stats.measured < 5 ? (
              <p className="mt-3 text-[12px] text-muted">
                Insights unlock once 5+ posts have impressions logged ({stats.measured} so far).
              </p>
            ) : null}
          </>
        )}
      </div>
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-canvas/70 px-3 py-3">
      <dt className="text-[11.5px] text-muted">{label}</dt>
      <dd className="mt-1 font-display text-[26px] leading-none tabular-nums">{value}</dd>
    </div>
  );
}
