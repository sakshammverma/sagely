"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CalendarDays, Clock3, FolderHeart, LayoutGrid } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { useMe } from "@/components/app/me";
import { Button, LinkButton } from "@/components/ui/button";
import { Card, EmptyState } from "@/components/ui/primitives";
import { Segmented } from "@/components/ui/interactive";
import { useToast } from "@/components/ui/toast";
import { getJson, requestJson } from "@/lib/api";
import { addDays, dayLabel, localToday, useCollections } from "./client";
import { CollectionsNudge, LogRow, MonthCalendar, RecapCard, SignedOutPrompt, StatsRow, TopCategories, groupByDay } from "./feed-parts";
import { SaveComposer } from "./save-composer";
import { SavesGrid } from "./saves-grid";
import type { FeedLogDTO, FeedStatsDTO } from "./types";

type Tab = "timeline" | "calendar" | "saves";

export function FeedView() {
  const me = useMe();
  const params = useSearchParams();
  const saveParam = params.get("save");

  if (me.loading) return <FeedSkeleton />;
  if (!me.data?.user) {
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
  const [today] = useState(() => localToday());
  const [tab, setTab] = useState<Tab>("timeline");
  const [version, setVersion] = useState(0);
  const bump = () => setVersion((v) => v + 1);
  const { collections, refresh: refreshCollections } = useCollections(true);

  const [stats, setStats] = useState<FeedStatsDTO | null>(null);
  const [days, setDays] = useState(14);
  const [logs, setLogs] = useState<FeedLogDTO[] | null>(null);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [dayLogs, setDayLogs] = useState<FeedLogDTO[] | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    getJson<{ stats: FeedStatsDTO }>(`/api/feed/stats?today=${today}`, ctrl.signal).then((r) => {
      if (!ctrl.signal.aborted && r.ok) setStats(r.stats);
    });
    getJson<{ logs: FeedLogDTO[] }>(`/api/feed/logs?from=${addDays(today, -(days - 1))}&to=${today}`, ctrl.signal).then((r) => {
      if (!ctrl.signal.aborted) setLogs(r.ok ? r.logs : []);
    });
    return () => ctrl.abort();
  }, [today, days, version]);

  useEffect(() => {
    if (!selectedDay) return;
    const ctrl = new AbortController();
    getJson<{ logs: FeedLogDTO[] }>(`/api/feed/logs?from=${selectedDay}&to=${selectedDay}`, ctrl.signal).then((r) => {
      if (!ctrl.signal.aborted) setDayLogs(r.ok ? r.logs : []);
    });
    return () => ctrl.abort();
  }, [selectedDay, version]);

  async function removeLog(id: string) {
    const r = await requestJson<object>("DELETE", `/api/feed/logs/${id}`);
    if (!r.ok) return toast(r.error.message, "error");
    toast("Removed from the log (still saved)");
    bump();
  }

  const groups = groupByDay(logs ?? []);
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
        <SaveComposer
          key={saveParam ?? "new"}
          collections={collections ?? []}
          initialUrl={saveParam ?? ""}
          onSaved={(r) => {
            toast(r.existed ? "Updated — it was already in your feed" : "Saved to My Feed");
            if (saveParam) router.replace(pathname);
            refreshCollections();
            bump();
          }}
        />

        <StatsRow stats={stats} />

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0">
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
              logs === null ? (
                <div className="space-y-3">
                  <div className="skeleton h-20 rounded-2xl" />
                  <div className="skeleton h-20 rounded-2xl" />
                </div>
              ) : (
                <div className="space-y-7">
                  <section>
                    <DayHeading label="Today" count={todayLogs.length} />
                    {todayLogs.length ? (
                      <ul className="space-y-2">
                        {todayLogs.map((l) => (
                          <LogRow key={l.id} log={l} onRemove={() => removeLog(l.id)} />
                        ))}
                      </ul>
                    ) : (
                      <p className="rounded-2xl border border-dashed border-line-strong px-4 py-5 text-center text-[13px] text-muted">
                        Nothing logged yet today. Paste a link above, or use “Log to today” on any save.
                      </p>
                    )}
                  </section>
                  {earlier.map(([d, list]) => (
                    <section key={d}>
                      <DayHeading label={dayLabel(d, today)} count={list.length} />
                      <ul className="space-y-2">
                        {list.map((l) => (
                          <LogRow key={l.id} log={l} onRemove={() => removeLog(l.id)} />
                        ))}
                      </ul>
                    </section>
                  ))}
                  {stats && stats.totalLogs > (logs?.length ?? 0) ? (
                    <div className="flex justify-center">
                      <Button variant="secondary" onClick={() => setDays((n) => Math.min(n + 30, 365))}>
                        Show earlier days
                      </Button>
                    </div>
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
                      <DayHeading label={dayLabel(selectedDay, today)} count={dayLogs?.length ?? 0} />
                      {dayLogs === null ? (
                        <div className="skeleton h-20 rounded-2xl" />
                      ) : dayLogs.length ? (
                        <ul className="space-y-2">
                          {dayLogs.map((l) => (
                            <LogRow key={l.id} log={l} onRemove={() => removeLog(l.id)} />
                          ))}
                        </ul>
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
              <SavesGrid collections={collections ?? []} version={version} onMutate={bump} />
            )}
          </div>

          <aside className="space-y-4">
            <RecapCard stats={stats} />
            <TopCategories stats={stats} />
            {collections && collections.length === 0 ? <CollectionsNudge /> : null}
          </aside>
        </div>
      </div>
    </>
  );
}

function DayHeading({ label, count }: { label: string; count: number }) {
  return (
    <h2 className="mb-2.5 flex items-baseline gap-2">
      <span className="font-display text-[22px] leading-none text-ink">{label}</span>
      <span className="text-[12px] tabular-nums text-muted">
        {count} log{count === 1 ? "" : "s"}
      </span>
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
