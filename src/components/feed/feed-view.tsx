"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CalendarDays, Clock3, FolderHeart, LayoutGrid } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { useMe } from "@/components/app/me";
import { Button, LinkButton } from "@/components/ui/button";
import { Card, EmptyState } from "@/components/ui/primitives";
import { Segmented } from "@/components/ui/interactive";
import { LoadError } from "@/components/ui/load-error";
import { useToast } from "@/components/ui/toast";
import { getJson, requestJson } from "@/lib/api";
import { addDays, dayLabel, localToday, useCollections } from "./client";
import { CollectionsNudge, LogRow, MonthCalendar, RecapCard, SignedOutPrompt, StatsRow, TopCategories, groupByDay } from "./feed-parts";
import { SaveComposer } from "./save-composer";
import { SavesGrid } from "./saves-grid";
import type { FeedLogDTO, FeedStatsDTO } from "./types";

type Tab = "timeline" | "calendar" | "saves";

/** The stats list logged days for this long, and the logs endpoint allows little more. */
const MAX_DAYS = 371;
/** The logs endpoint returns at most this many. */
const MAX_LOGS = 500;

const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

export function FeedView() {
  const me = useMe();
  const params = useSearchParams();
  const saveParam = params.get("save");

  if (me.loading) return <FeedSkeleton />;
  // No answer about the session isn't the same as signed out.
  if (!me.data) {
    return (
      <>
        <PageHeader title="My Feed" description="Everything that caught your eye — saved as links, credited to the creators." />
        <LoadError title="Couldn’t load your feed" message="Check your connection and try again." onRetry={me.refresh} />
      </>
    );
  }
  if (!me.data.user) {
    const next = saveParam ? `/app/feed?save=${encodeURIComponent(saveParam)}` : "/app/feed";
    return (
      <>
        <PageHeader title="My Feed" description="Everything that caught your eye — saved as links, credited to the creators." />
        <SignedOutPrompt
          next={next}
          title={saveParam ? "Sign in to save this reel" : "Start your feed"}
          body="Save Reels and YouTube videos into collections, log what caught your eye each day and get a weekly recap. We store links and your notes — never the videos."
        />
      </>
    );
  }
  return <SignedInFeed saveParam={saveParam} />;
}

function SignedInFeed({ saveParam }: { saveParam: string | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const [today, setToday] = useState(() => localToday());
  const [tab, setTab] = useState<Tab>("timeline");
  const [version, setVersion] = useState(0);
  const bump = () => {
    setToday(localToday());
    setVersion((v) => v + 1);
  };
  const { collections, error: collectionsError, refresh: refreshCollections } = useCollections(true);
  const panel = useRef<HTMLDivElement>(null);

  const [stats, setStats] = useState<FeedStatsDTO | null>(null);
  const [statsError, setStatsError] = useState<string | null>(null);
  const [days, setDays] = useState(14);
  /** `days` is the range the items cover, which trails the requested one while loading. */
  const [logs, setLogs] = useState<{ days: number; items: FeedLogDTO[] } | null>(null);
  const [logsError, setLogsError] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [dayState, setDayState] = useState<{ day: string; items: FeedLogDTO[] | null; error: string | null } | null>(null);
  const [removing, setRemoving] = useState<string[]>([]);

  // Left open past midnight, "today" has to move on.
  useEffect(() => {
    const check = () => document.visibilityState === "visible" && setToday(localToday());
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    return () => {
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("focus", check);
    };
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    getJson<{ stats: FeedStatsDTO }>(`/api/feed/stats?today=${today}`, ctrl.signal).then((r) => {
      if (ctrl.signal.aborted) return;
      if (r.ok) setStats(r.stats);
      setStatsError(r.ok ? null : r.error.message);
    });
    return () => ctrl.abort();
  }, [today, version]);

  useEffect(() => {
    const ctrl = new AbortController();
    getJson<{ logs: FeedLogDTO[] }>(`/api/feed/logs?from=${addDays(today, -(days - 1))}&to=${today}`, ctrl.signal).then((r) => {
      if (ctrl.signal.aborted) return;
      if (r.ok) setLogs({ days, items: r.logs });
      setLogsError(r.ok ? null : r.error.message);
    });
    return () => ctrl.abort();
  }, [today, days, version]);

  useEffect(() => {
    if (!selectedDay) return;
    const ctrl = new AbortController();
    getJson<{ logs: FeedLogDTO[] }>(`/api/feed/logs?from=${selectedDay}&to=${selectedDay}`, ctrl.signal).then((r) => {
      if (ctrl.signal.aborted) return;
      setDayState((s) =>
        r.ok
          ? { day: selectedDay, items: r.logs, error: null }
          : { day: selectedDay, items: s?.day === selectedDay ? s.items : null, error: r.error.message },
      );
    });
    return () => ctrl.abort();
  }, [selectedDay, version]);

  function retry() {
    setStatsError(null);
    setLogsError(null);
    setDayState((s) => (s?.error ? { ...s, error: null } : s));
    bump();
  }

  async function removeLog(id: string) {
    setRemoving((ids) => [...ids, id]);
    const r = await requestJson<object>("DELETE", `/api/feed/logs/${id}`);
    setRemoving((ids) => ids.filter((x) => x !== id));
    if (!r.ok) return toast(r.error.message, "error");
    setLogs((l) => l && { ...l, items: l.items.filter((x) => x.id !== id) });
    setDayState((s) => s && { ...s, items: s.items?.filter((x) => x.id !== id) ?? null });
    toast("Removed from the log (still saved)");
    bump();
    // The button that had focus has gone with its row.
    setTimeout(() => {
      if (document.activeElement === document.body) panel.current?.focus({ preventScroll: true });
    }, 50);
  }

  const row = (l: FeedLogDTO) => <LogRow key={l.id} log={l} removing={removing.includes(l.id)} onRemove={() => removeLog(l.id)} />;

  const day = dayState?.day === selectedDay ? dayState : null;

  const loadedFrom = logs ? addDays(today, -(logs.days - 1)) : today;
  const nextLoggedDay = stats?.days.reduce<string | null>((best, d) => (d.date < loadedFrom && (!best || d.date > best) ? d.date : best), null) ?? null;
  const loadingEarlier = logs !== null && days !== logs.days && !logsError;
  const hasEarlier =
    logs !== null && logs.days < MAX_DAYS && logs.items.length < MAX_LOGS && (stats ? nextLoggedDay !== null : statsError !== null);
  const outOfReach =
    stats !== null &&
    logs !== null &&
    (logs.items.length >= MAX_LOGS ? stats.totalLogs > logs.items.length : stats.totalLogs > stats.days.reduce((n, d) => n + d.count, 0));
  const showEarlier = () => {
    if (!logs) return;
    // Reach at least the next day with something in it, so the button never appears to do nothing.
    const reach = nextLoggedDay ? daysBetween(nextLoggedDay, today) + 1 : 0;
    setDays(Math.min(MAX_DAYS, Math.max(logs.days + 30, reach)));
  };

  const groups = groupByDay(logs?.items ?? []);
  const todayLogs = groups.find(([d]) => d === today)?.[1] ?? [];
  const earlier = groups.filter(([d]) => d !== today);

  return (
    <>
      <PageHeader
        title="My Feed"
        description="Everything that caught your eye — saved as links, credited to the creators."
        actions={
          <LinkButton href="/app/collections" variant="secondary" leading={<FolderHeart className="size-4" />}>
            Collections
          </LinkButton>
        }
      />

      <div className="space-y-6">
        {collectionsError && !collections ? (
          <LoadError title="Couldn’t load your collections" message={collectionsError} onRetry={refreshCollections} />
        ) : null}

        <SaveComposer
          key={saveParam ?? "new"}
          collections={collections}
          initialUrl={saveParam ?? ""}
          onSaved={(r) => {
            toast(r.existed ? "Updated — it was already in your feed" : "Saved to My Feed");
            if (saveParam) router.replace(pathname);
            refreshCollections();
            bump();
          }}
        />

        {statsError && !stats ? (
          <LoadError title="Couldn’t load your stats" message={statsError} onRetry={retry} />
        ) : (
          <StatsRow stats={stats} />
        )}

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div ref={panel} tabIndex={-1} className="min-w-0 outline-none">
            <Segmented<Tab>
              value={tab}
              onChange={setTab}
              ariaLabel="View"
              className="mb-5"
              options={[
                { value: "timeline", label: "Timeline", icon: <Clock3 className="size-4" /> },
                { value: "calendar", label: "Calendar", icon: <CalendarDays className="size-4" /> },
                { value: "saves", label: "All saves", icon: <LayoutGrid className="size-4" /> },
              ]}
            />

            {tab === "timeline" ? (
              logs === null && logsError ? (
                <LoadError title="Couldn’t load your timeline" message={logsError} onRetry={retry} />
              ) : logs === null ? (
                <div className="space-y-3" aria-busy="true">
                  <div className="skeleton h-20 rounded-2xl" />
                  <div className="skeleton h-20 rounded-2xl" />
                </div>
              ) : (
                <div className="space-y-7">
                  {logsError && days === logs.days ? (
                    <LoadError title="Couldn’t refresh your timeline" message={logsError} onRetry={retry} />
                  ) : null}
                  <section>
                    <DayHeading label="Today" count={todayLogs.length} />
                    {todayLogs.length ? (
                      <ul className="space-y-2">{todayLogs.map(row)}</ul>
                    ) : (
                      <p className="rounded-2xl border border-dashed border-line-strong px-4 py-5 text-center text-[13px] text-muted">
                        Nothing logged yet today. Paste a link above, or use “Log to today” on any save.
                      </p>
                    )}
                  </section>
                  {earlier.map(([d, list]) => (
                    <section key={d}>
                      <DayHeading label={dayLabel(d, today)} count={list.length} />
                      <ul className="space-y-2">{list.map(row)}</ul>
                    </section>
                  ))}
                  {logsError && days !== logs.days ? (
                    <LoadError title="Couldn’t load earlier days" message={logsError} onRetry={retry} />
                  ) : hasEarlier ? (
                    <div className="flex justify-center">
                      <Button variant="secondary" loading={loadingEarlier} onClick={showEarlier}>
                        Show earlier days
                      </Button>
                    </div>
                  ) : outOfReach ? (
                    <p className="text-center text-[13px] text-muted">
                      {logs.items.length >= MAX_LOGS ? `Showing your latest ${MAX_LOGS} logs.` : "Showing the last year of logs."} Pick a day in the calendar to look further back.
                    </p>
                  ) : earlier.length === 0 && stats?.totalLogs === 0 ? (
                    <EmptyState
                      icon={<Clock3 className="size-5" />}
                      title="Your timeline starts with one save"
                      description="Each day you log what caught your eye. Keep it up for a streak — and a weekly recap of your taste."
                    />
                  ) : null}
                </div>
              )
            ) : tab === "calendar" ? (
              <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                <Card className="p-5">
                  <MonthCalendar stats={stats} today={today} selected={selectedDay} onSelect={setSelectedDay} />
                </Card>
                <div>
                  {selectedDay ? (
                    <>
                      <DayHeading label={dayLabel(selectedDay, today)} count={day?.items?.length} />
                      {day?.error ? <LoadError className="mb-2" title="Couldn’t load this day" message={day.error} onRetry={retry} /> : null}
                      {!day?.items ? (
                        day?.error ? null : <div className="skeleton h-20 rounded-2xl" aria-busy="true" />
                      ) : day.items.length ? (
                        <ul className="space-y-2">{day.items.map(row)}</ul>
                      ) : (
                        <p className="text-[13px] text-muted">Nothing logged that day.</p>
                      )}
                    </>
                  ) : (
                    <p className="rounded-2xl border border-dashed border-line-strong px-4 py-6 text-center text-[13px] text-muted">
                      Pick a day to see what you logged.
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <>
                <h2 className="sr-only">All saves</h2>
                <SavesGrid collections={collections} version={version} onMutate={bump} />
              </>
            )}
          </div>

          <aside className="space-y-4">
            <RecapCard stats={stats} />
            {statsError && !stats ? null : <TopCategories stats={stats} />}
            {collections && collections.length === 0 ? <CollectionsNudge /> : null}
          </aside>
        </div>
      </div>
    </>
  );
}

function DayHeading({ label, count }: { label: string; count?: number }) {
  return (
    <h2 className="mb-2.5 flex items-baseline gap-2">
      <span className="font-display text-[22px] leading-none text-ink">{label}</span>
      {count === undefined ? null : (
        <span className="text-[12px] tabular-nums text-muted">
          {count} log{count === 1 ? "" : "s"}
        </span>
      )}
    </h2>
  );
}

function FeedSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="skeleton h-11 w-48 rounded-xl" />
      <div className="skeleton h-16 rounded-3xl" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="skeleton h-28 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
