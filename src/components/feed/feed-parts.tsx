"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, BookmarkCheck, ChevronLeft, ChevronRight, Flame, FolderHeart, LogIn, Sparkles, X } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/primitives";
import { PlatformGlyph, ReelThumb } from "@/components/social/reel-card";
import { categoryMeta } from "@/lib/feed-categories";
import { cn } from "@/lib/utils";
import { addDays, dayLabel } from "./client";
import type { FeedLogDTO, FeedStatsDTO } from "./types";

/* ── Signed out ────────────────────────────────────────────── */

export function SignedOutPrompt({ next, title, body }: { next: string; title: string; body: string }) {
  return (
    <Card className="mx-auto max-w-xl px-6 py-12 text-center sm:px-10">
      <div className="mx-auto mb-4 grid size-12 place-items-center rounded-2xl border border-line bg-canvas text-sage">
        <BookmarkCheck className="size-5" />
      </div>
      <h2 className="font-display text-[30px] leading-tight">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-[14px] leading-relaxed text-muted">{body}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <LinkButton href={`/sign-up?next=${encodeURIComponent(next)}`}>Create free account</LinkButton>
        <LinkButton href={`/sign-in?next=${encodeURIComponent(next)}`} variant="secondary" leading={<LogIn className="size-4" />}>
          Sign in
        </LinkButton>
      </div>
      <p className="mt-5 text-[12px] text-faint">Saves are private until you put them in a public collection.</p>
    </Card>
  );
}

/* ── Stats ─────────────────────────────────────────────────── */

export function StatsRow({ stats }: { stats: FeedStatsDTO | null }) {
  const tiles = [
    {
      label: "Day streak",
      value: stats?.currentStreak ?? 0,
      hint: stats ? (stats.longestStreak ? `Best: ${stats.longestStreak} day${stats.longestStreak === 1 ? "" : "s"}` : "Log something to start") : "",
      icon: <Flame className="size-4" />,
      accent: (stats?.currentStreak ?? 0) > 0,
    },
    { label: "Logged today", value: stats?.logsToday ?? 0, hint: stats ? `${stats.logsThisWeek} this week` : "" },
    { label: "Saved · 7 days", value: stats?.savesLast7Days ?? 0, hint: stats ? `${stats.totalSaves} saved in total` : "" },
    { label: "Collections", value: stats?.collectionCount ?? 0, hint: "", href: "/app/collections" },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {tiles.map((t) => {
        const inner = (
          <>
            <p className="flex items-center gap-1.5 text-[12px] font-medium text-muted">
              {t.icon ? <span className={cn(t.accent ? "text-wine" : "text-faint")}>{t.icon}</span> : null}
              {t.label}
            </p>
            {stats ? (
              <p className="mt-1.5 font-display text-[34px] leading-none tabular-nums text-ink">{t.value}</p>
            ) : (
              <div className="skeleton mt-2 h-8 w-12 rounded-lg" />
            )}
            <p className="mt-1.5 min-h-4 text-[11.5px] text-muted">{t.hint}</p>
          </>
        );
        return t.href ? (
          <Link key={t.label} href={t.href} className="rounded-2xl border border-line bg-surface p-4 shadow-soft transition hover:border-line-strong">
            {inner}
          </Link>
        ) : (
          <div key={t.label} className="rounded-2xl border border-line bg-surface p-4 shadow-soft">
            {inner}
          </div>
        );
      })}
    </div>
  );
}

/* ── Timeline ──────────────────────────────────────────────── */

export function groupByDay(logs: FeedLogDTO[]) {
  const map = new Map<string, FeedLogDTO[]>();
  for (const l of logs) map.set(l.localDate, [...(map.get(l.localDate) ?? []), l]);
  return [...map.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1));
}

export function LogRow({ log, onRemove, removing }: { log: FeedLogDTO; onRemove?: () => void; removing?: boolean }) {
  const r = log.reel;
  const cat = categoryMeta(r.category);
  const vertical = r.kind === "reel" || r.kind === "short";
  return (
    <li aria-busy={removing || undefined} className={cn("group flex gap-3 rounded-2xl border border-line bg-surface p-2.5 pr-3 shadow-soft", removing && "opacity-60")}>
      {/* Repeats the title link, so it is left out of the tab order and the accessibility tree. */}
      <a
        href={r.url}
        target="_blank"
        rel="noopener noreferrer"
        className={cn("relative shrink-0 overflow-hidden rounded-xl bg-cream", vertical ? "aspect-[4/5] w-14" : "aspect-video w-24")}
        tabIndex={-1}
        aria-hidden
      >
        <ReelThumb reel={r} />
      </a>
      <div className="min-w-0 flex-1 py-0.5">
        <p className="flex items-center gap-1.5 text-[11.5px] text-muted">
          <PlatformGlyph platform={r.platform} />
          <span className="truncate">{r.creatorName ?? (r.platform === "youtube" ? "YouTube" : "Instagram")}</span>
          {cat ? (
            <span className="ml-1 inline-flex shrink-0 items-center gap-1">
              <span className="size-1.5 rounded-full" style={{ background: cat.color }} />
              {cat.short}
            </span>
          ) : null}
          <span className="ml-auto shrink-0 tabular-nums text-faint">
            {new Date(log.loggedAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}
          </span>
        </p>
        <a href={r.url} target="_blank" rel="noopener noreferrer" className="block py-1 text-[13.5px] font-medium leading-snug text-ink hover:underline">
          <span className="line-clamp-2 break-words sm:line-clamp-1">{r.title ?? "Untitled save"}</span>
        </a>
        {log.reaction || r.note ? <p className="line-clamp-2 break-words text-[12.5px] text-ink-soft">“{log.reaction || r.note}”</p> : null}
      </div>
      {onRemove ? (
        <button
          type="button"
          onClick={onRemove}
          disabled={removing}
          className="grid size-8 shrink-0 place-items-center self-center rounded-lg text-faint transition hover:bg-cream hover:text-ink focus-visible:opacity-100 group-hover:opacity-100 pointer-fine:opacity-0"
          aria-label={`Remove ${r.title ?? "this save"} from this day’s log (keeps the save)`}
          title="Remove from log (keeps the save)"
        >
          <X className="size-4" />
        </button>
      ) : null}
    </li>
  );
}

/* ── Calendar heatmap ──────────────────────────────────────── */

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function MonthCalendar({
  stats,
  today,
  selected,
  onSelect,
}: {
  stats: FeedStatsDTO | null;
  today: string;
  selected: string | null;
  onSelect: (d: string) => void;
}) {
  const [month, setMonth] = useState(today.slice(0, 7)); // YYYY-MM
  const counts = new Map((stats?.days ?? []).map((d) => [d.date, d.count]));
  const first = `${month}-01`;
  const dow = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
  const cells: (string | null)[] = [
    ...Array.from({ length: dow }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => addDays(first, i)),
  ];
  const monthTotal = cells.reduce((n, d) => n + (d ? counts.get(d) ?? 0 : 0), 0);
  const label = new Date(`${first}T00:00:00Z`).toLocaleDateString(undefined, { month: "long", year: "numeric", timeZone: "UTC" });
  const shift = (n: number) => {
    const d = new Date(`${first}T00:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() + n);
    setMonth(d.toISOString().slice(0, 7));
  };
  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <div>
          <p className="text-[15px] font-semibold text-ink" aria-live="polite">
            {label}
          </p>
          <p className="text-[12px] text-muted">{stats ? `${monthTotal} log${monthTotal === 1 ? "" : "s"} this month` : "Log counts haven’t loaded yet"}</p>
        </div>
        <div className="flex gap-1">
          <button type="button" onClick={() => shift(-1)} className="grid size-9 place-items-center rounded-xl border border-line bg-surface hover:bg-cream" aria-label="Previous month">
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => shift(1)}
            disabled={month >= today.slice(0, 7)}
            className="grid size-9 place-items-center rounded-xl border border-line bg-surface hover:bg-cream disabled:opacity-40"
            aria-label="Next month"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1.5 text-center">
        {WEEKDAYS.map((w) => (
          <span key={w} className="pb-1 text-[10.5px] font-medium uppercase tracking-wide text-faint">
            {w.slice(0, 1)}
            <span className="max-sm:hidden">{w.slice(1)}</span>
          </span>
        ))}
        {cells.map((d, i) => {
          if (!d) return <span key={`e${i}`} />;
          const n = counts.get(d) ?? 0;
          const future = d > today;
          const level = n === 0 ? 0 : n === 1 ? 1 : n <= 3 ? 2 : 3;
          return (
            <button
              key={d}
              type="button"
              disabled={future}
              onClick={() => onSelect(d)}
              aria-pressed={selected === d}
              aria-label={stats ? `${dayLabel(d, today)}: ${n} log${n === 1 ? "" : "s"}` : dayLabel(d, today)}
              className={cn(
                "relative grid aspect-square place-items-center rounded-xl text-[12.5px] tabular-nums transition",
                future && "opacity-35",
                level === 0 && "bg-cream/60 text-muted hover:bg-cream",
                level === 1 && "bg-accent text-primary-deep",
                level === 2 && "bg-sage text-[#fbfaf5]",
                level === 3 && "bg-primary text-[#fbfaf5]",
                selected === d && "ring-2 ring-wine ring-offset-2 ring-offset-surface",
                d === today && selected !== d && "ring-1 ring-ink/30",
              )}
            >
              {Number(d.slice(8))}
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex items-center justify-end gap-1.5 text-[11px] text-muted">
        Less
        <span className="size-3 rounded bg-cream" />
        <span className="size-3 rounded bg-accent" />
        <span className="size-3 rounded bg-sage" />
        <span className="size-3 rounded bg-primary" />
        More
      </div>
    </div>
  );
}

/* ── Side panels ───────────────────────────────────────────── */

export function TopCategories({ stats }: { stats: FeedStatsDTO | null }) {
  return (
    <Card className="p-5">
      <h2 className="text-[15px] font-semibold text-ink">What you save</h2>
      <p className="mt-0.5 text-[12.5px] text-muted">From the categories you chose — nothing inferred.</p>
      {!stats ? (
        <div className="mt-4 space-y-2">
          <div className="skeleton h-4 rounded" />
          <div className="skeleton h-4 w-4/5 rounded" />
        </div>
      ) : stats.topCategories.length === 0 ? (
        <p className="mt-4 text-[13px] text-muted">Pick a category when you save and your mix shows up here.</p>
      ) : (
        <ul className="mt-4 space-y-2.5">
          {stats.topCategories.slice(0, 6).map((c) => {
            const meta = categoryMeta(c.key);
            return (
              <li key={c.key}>
                <div className="mb-1 flex justify-between text-[12.5px]">
                  <span className="text-ink-soft">{meta?.label ?? c.key}</span>
                  <span className="tabular-nums text-muted">
                    {Math.round(c.share * 100)}% · {c.count}
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-cream">
                  <div className="h-full rounded-full" style={{ width: `${Math.max(4, c.share * 100)}%`, background: meta?.color }} />
                </div>
              </li>
            );
          })}
          {stats.uncategorized ? <li className="pt-1 text-[11.5px] text-faint">{stats.uncategorized} without a category</li> : null}
        </ul>
      )}
    </Card>
  );
}

export function RecapCard({ stats }: { stats: FeedStatsDTO | null }) {
  return (
    <Link
      href="/app/recap"
      className="group block overflow-hidden rounded-[var(--radius-card)] border border-primary/20 bg-primary p-5 text-[#fbfaf5] shadow-lift transition hover:bg-primary-hover"
    >
      <p className="flex items-center gap-1.5 text-[11.5px] font-medium uppercase tracking-[0.14em] text-[#fbfaf5]/70">
        <Sparkles className="size-3.5" /> Weekly recap
      </p>
      <p className="mt-2 font-display text-[28px] leading-tight">Your week in reels</p>
      <p className="mt-1.5 text-[13px] leading-relaxed text-[#fbfaf5]/80">
        {stats && stats.logsThisWeek > 0
          ? `${stats.logsThisWeek} log${stats.logsThisWeek === 1 ? "" : "s"} so far this week. See your mix and make a shareable card.`
          : "Log what catches your eye this week and get a shareable recap on Sunday."}
      </p>
      <span className="mt-4 inline-flex items-center gap-1 text-[13px] font-medium">
        Open recap <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}

export function CollectionsNudge() {
  return (
    <Card className="p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-primary">
          <FolderHeart className="size-5" />
        </span>
        <div>
          <h2 className="text-[14.5px] font-semibold text-ink">Organise into collections</h2>
          <p className="mt-1 text-[12.5px] leading-relaxed text-muted">Group saves into themes and choose which ones the world can see.</p>
          <LinkButton href="/app/collections" size="sm" variant="secondary" className="mt-3">
            Set up collections
          </LinkButton>
        </div>
      </div>
    </Card>
  );
}
