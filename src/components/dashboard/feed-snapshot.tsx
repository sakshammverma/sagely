"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, BookmarkCheck, Flame, FolderHeart } from "lucide-react";
import { useMe } from "@/components/app/me";
import type { FeedStatsDTO } from "@/components/feed/types";
import { LinkButton } from "@/components/ui/button";
import { LoadError } from "@/components/ui/load-error";
import { Card } from "@/components/ui/primitives";
import { getJson } from "@/lib/api";
import { categoryMeta } from "@/lib/feed-categories";

function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Dashboard card for the social layer: real feed stats when signed in, an invitation otherwise. */
export function FeedSnapshot() {
  const me = useMe();
  const signedIn = Boolean(me.data?.user);
  const [stats, setStats] = useState<FeedStatsDTO | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!signedIn) return;
    const ctrl = new AbortController();
    getJson<{ stats: FeedStatsDTO }>(`/api/feed/stats?today=${localToday()}`, ctrl.signal).then((r) => {
      if (ctrl.signal.aborted) return;
      if (r.ok) setStats(r.stats);
      setError(r.ok ? null : r.error.message);
    });
    return () => ctrl.abort();
  }, [signedIn, attempt]);

  if (me.loading) return <div className="skeleton mt-6 h-36 rounded-3xl" />;

  // No answer about the session isn't the same as signed out.
  if (!me.data) {
    return <LoadError className="mt-6" title="Couldn’t load My Feed" message="Check your connection and try again." onRetry={me.refresh} />;
  }

  if (!signedIn) {
    return (
      <Card className="mt-6 flex flex-col gap-4 p-6 sm:flex-row sm:items-center">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-accent text-primary">
          <BookmarkCheck className="size-5" />
        </span>
        <div className="flex-1">
          <h2 className="font-display text-[22px] leading-tight">Keep the reels that stuck with you</h2>
          <p className="mt-1 text-[13.5px] text-muted">
            Save links into collections, log your daily finds, share a public profile and get a weekly recap. Free on every plan.
          </p>
        </div>
        <LinkButton href="/sign-up?next=/app/feed" variant="secondary">
          Create a free account
        </LinkButton>
      </Card>
    );
  }

  const top = stats?.topCategories[0] ? categoryMeta(stats.topCategories[0].key) : null;
  const tiles = [
    { icon: Flame, label: "Day streak", href: "/app/feed", value: stats?.currentStreak },
    { icon: BookmarkCheck, label: "Saved · 7 days", href: "/app/feed", value: stats?.savesLast7Days },
    { icon: FolderHeart, label: "Collections", href: "/app/collections", value: stats?.collectionCount },
  ];
  return (
    <Card className="mt-6 p-6">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="font-display text-[22px] leading-tight">My Feed</h2>
        {top ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-cream px-2.5 py-0.5 text-[12px] text-muted">
            <span className="size-1.5 rounded-full" style={{ background: top.color }} /> Mostly {top.short}
          </span>
        ) : null}
        <div className="ml-auto flex gap-2">
          <LinkButton href="/app/recap" variant="ghost" size="sm">
            Weekly recap
          </LinkButton>
          <LinkButton href="/app/feed" size="sm" trailing={<ArrowRight className="size-3.5" />}>
            Open feed
          </LinkButton>
        </div>
      </div>
      {error && !stats ? (
        <LoadError
          className="mt-4"
          title="Couldn’t load your stats"
          message={error}
          onRetry={() => {
            setError(null);
            setAttempt((n) => n + 1);
          }}
        />
      ) : (
        <div className="mt-4 grid grid-cols-3 gap-3">
          {tiles.map((t) => (
            <Link key={t.label} href={t.href} className="rounded-2xl border border-line bg-canvas/60 p-3.5 transition hover:bg-cream/60">
              <t.icon className="size-4 text-sage" />
              {t.value === undefined ? (
                <div className="skeleton mt-2 h-7 w-10 rounded-lg" />
              ) : (
                <div className="mt-2 font-display text-[28px] leading-none tabular-nums">{t.value}</div>
              )}
              <div className="mt-1 text-[12px] text-muted">{t.label}</div>
            </Link>
          ))}
        </div>
      )}
      {stats && stats.totalSaves === 0 ? (
        <p className="mt-3 text-[13px] text-muted">Nothing saved yet — paste your first reel link in My Feed.</p>
      ) : null}
    </Card>
  );
}
