"use client";

import { useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Info, Plus, Send, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog } from "@/components/ui/interactive";
import { Badge, Card, EmptyState, Input, Label, Skeleton } from "@/components/ui/primitives";
import { TargetIcon } from "@/components/ui/platform-icons";
import { useToast } from "@/components/ui/toast";
import { useHydrated, useWorkspace, workspace, type PlannedPost } from "@/lib/store";
import type { PublishedPost } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CopyButton } from "./copy-button";
import { dayKey, toLocalInput } from "./helpers";
import { PlanPostDialog, type PlanPostInitial } from "./plan-post-dialog";

type Entry =
  | { kind: "planned"; id: string; date: Date; post: PlannedPost }
  | { kind: "published"; id: string; date: Date; post: PublishedPost };

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function monthGrid(year: number, month: number) {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7; // Monday-first
  const start = new Date(year, month, 1 - offset);
  const days: Date[] = [];
  for (let i = 0; i < 42; i++) days.push(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  // Trim a trailing week that is entirely in the next month.
  return days.slice(35).every((d) => d.getMonth() !== month) ? days.slice(0, 35) : days;
}

export function CalendarView() {
  const ws = useWorkspace();
  const hydrated = useHydrated();
  const today = new Date();
  const [cursor, setCursor] = useState({ y: today.getFullYear(), m: today.getMonth() });
  const [plan, setPlan] = useState<PlanPostInitial | null>(null);
  const [selected, setSelected] = useState<Entry | null>(null);
  const [openDay, setOpenDay] = useState<Date | null>(null);
  const [dragOver, setDragOver] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const toast = useToast();

  const entriesByDay = useMemo(() => {
    const map = new Map<string, Entry[]>();
    const push = (e: Entry) => {
      const k = dayKey(e.date);
      map.set(k, [...(map.get(k) ?? []), e]);
    };
    ws.planned.forEach((p) => push({ kind: "planned", id: p.id, date: new Date(p.date), post: p }));
    ws.published.forEach((p) => push({ kind: "published", id: p.id, date: new Date(p.publishedAt), post: p }));
    map.forEach((list) => list.sort((a, b) => a.date.getTime() - b.date.getTime()));
    return map;
  }, [ws.planned, ws.published]);

  const days = monthGrid(cursor.y, cursor.m);
  const monthLabel = new Date(cursor.y, cursor.m, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" });

  const shift = (delta: number) =>
    setCursor((c) => {
      const d = new Date(c.y, c.m + delta, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });

  const monthEntries = days
    .filter((d) => d.getMonth() === cursor.m)
    .map((d) => ({ d, list: entriesByDay.get(dayKey(d)) ?? [] }))
    .filter((x) => x.list.length > 0);

  const dropOn = (day: Date, plannedId: string) => {
    const p = ws.planned.find((x) => x.id === plannedId);
    if (!p) return;
    const old = new Date(p.date);
    const next = new Date(day.getFullYear(), day.getMonth(), day.getDate(), old.getHours(), old.getMinutes());
    if (next.getTime() === old.getTime()) return;
    workspace.movePlanned(p.id, next.toISOString());
    toast(`Moved to ${dayLabel(next)}`);
  };

  return (
    <>
      <PageHeader
        title="Calendar"
        description="Plan when each post goes out and see what you’ve already published."
        actions={
          <Button leading={<Plus className="size-4" />} onClick={() => setPlan({})}>
            Plan a post
          </Button>
        }
      />

      <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-warn/20 bg-warn-soft/60 px-4 py-3 text-[13px] leading-relaxed text-ink-soft">
        <Info className="mt-0.5 size-4 shrink-0 text-warn" />
        <p>
          <span className="font-medium text-ink">Direct publishing isn’t connected yet.</span> Planned posts are
          reminders — copy the draft and post it yourself, then log it as published so Sagely can learn from it.
        </p>
      </div>

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
          <h2
            ref={heading}
            tabIndex={-1}
            aria-live="polite"
            className="min-w-0 font-display text-[24px] leading-none focus:outline-none sm:text-[28px]"
          >
            {/* The server may be in another time zone or language. */}
            {hydrated ? monthLabel : "\u00a0"}
          </h2>
          <div className="flex shrink-0 items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setCursor({ y: today.getFullYear(), m: today.getMonth() })}
            >
              Today
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label="Previous month" onClick={() => shift(-1)}>
              <ChevronLeft className="size-4" />
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label="Next month" onClick={() => shift(1)}>
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>

        {!hydrated ? (
          <Skeleton className="m-5 h-96" />
        ) : (
          <>
            {/* Month grid — tablet & desktop */}
            <div className="hidden md:block">
              <div className="grid grid-cols-7 border-b border-line bg-canvas/50">
                {WEEKDAYS.map((d) => (
                  <div key={d} className="px-3 py-2 text-[11.5px] font-medium uppercase tracking-[0.1em] text-muted">
                    {d}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7">
                {days.map((d, i) => {
                  const k = dayKey(d);
                  const list = entriesByDay.get(k) ?? [];
                  const inMonth = d.getMonth() === cursor.m;
                  const isToday = k === dayKey(today);
                  return (
                    <div
                      key={k}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOver(k);
                      }}
                      onDragLeave={(e) => {
                        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
                        setDragOver((v) => (v === k ? null : v));
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragOver(null);
                        const id = e.dataTransfer.getData("text/plain");
                        if (id) dropOn(d, id);
                      }}
                      className={cn(
                        "group relative min-h-[118px] border-line p-1.5 transition-colors lg:min-h-[132px]",
                        i % 7 !== 6 && "border-r",
                        i < days.length - 7 && "border-b",
                        !inMonth && "bg-canvas/40",
                        dragOver === k && "bg-accent-soft",
                      )}
                    >
                      <div className="flex items-center justify-between px-1 pb-1">
                        <span
                          aria-current={isToday ? "date" : undefined}
                          className={cn(
                            "grid size-7 place-items-center rounded-full text-[12.5px] tabular-nums",
                            isToday ? "bg-primary font-semibold text-surface" : inMonth ? "text-ink" : "text-faint",
                          )}
                        >
                          {d.getDate()}
                        </span>
                        <button
                          type="button"
                          aria-label={`Plan a post on ${dayLabel(d)}`}
                          onClick={() => setPlan({ date: d })}
                          className="grid size-7 place-items-center rounded-md text-muted opacity-0 transition hover:bg-cream hover:text-ink focus-visible:opacity-100 group-hover:opacity-100 pointer-coarse:size-8 pointer-coarse:opacity-100"
                        >
                          <Plus className="size-3.5" />
                        </button>
                      </div>
                      <div className="space-y-1">
                        {list.slice(0, 3).map((e) => (
                          <EntryChip key={e.id} e={e} onClick={() => setSelected(e)} />
                        ))}
                        {list.length > 3 ? (
                          <button
                            type="button"
                            onClick={() => setOpenDay(d)}
                            aria-label={`+${list.length - 3} more: show all ${list.length} posts on ${dayLabel(d)}`}
                            className="flex min-h-6 w-full items-center rounded-lg px-1.5 text-left text-[11.5px] font-medium text-primary transition hover:bg-cream pointer-coarse:min-h-8"
                          >
                            +{list.length - 3} more
                          </button>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Agenda — mobile */}
            <div className="md:hidden">
              {monthEntries.length === 0 ? (
                <EmptyState
                  icon={<CalendarDays className="size-5" />}
                  title="Nothing this month"
                  description="Plan a post to see it here."
                />
              ) : (
                <ul className="divide-y divide-line">
                  {monthEntries.map(({ d, list }) => (
                    <li key={dayKey(d)} className="flex gap-4 px-4 py-4">
                      <div className="w-11 shrink-0 text-center">
                        <div className="text-[10.5px] font-medium uppercase text-muted">
                          {d.toLocaleDateString(undefined, { weekday: "short" })}
                        </div>
                        <div className="font-display text-[26px] leading-none">{d.getDate()}</div>
                      </div>
                      <div className="min-w-0 flex-1 space-y-1.5">
                        {list.map((e) => (
                          <EntryChip key={e.id} e={e} onClick={() => setSelected(e)} large />
                        ))}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
      </Card>

      <div className="mt-4 flex flex-wrap items-center gap-4 pb-10 text-[12px] text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full border-[1.5px] border-primary bg-surface" /> Planned
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-sage" /> Published (logged)
        </span>
        <span className="hidden md:inline">Drag a planned post to another day, or open it to pick a new time.</span>
      </div>

      <Dialog open={!!openDay} onClose={() => setOpenDay(null)} title={openDay ? dayLabel(openDay) : "Posts"}>
        {openDay ? (
          <>
            <ul className="space-y-1.5">
              {(entriesByDay.get(dayKey(openDay)) ?? []).map((e) => (
                <li key={e.id}>
                  <EntryChip
                    e={e}
                    large
                    onClick={() => {
                      setOpenDay(null);
                      setSelected(e);
                    }}
                  />
                </li>
              ))}
            </ul>
            <div className="mt-5 flex justify-end">
              <Button
                variant="secondary"
                size="sm"
                leading={<Plus className="size-3.5" />}
                onClick={() => {
                  setPlan({ date: openDay });
                  setOpenDay(null);
                }}
              >
                Plan a post
              </Button>
            </div>
          </>
        ) : null}
      </Dialog>
      {/* After the day dialog, so that one has closed and handed focus back before these open. */}
      <PlanPostDialog open={!!plan} onClose={() => setPlan(null)} initial={plan ?? undefined} allowPickFromLibrary />
      <EntryDialog
        entry={selected}
        onClose={() => setSelected(null)}
        onRemoved={() => {
          toast("Removed from calendar");
          setSelected(null);
          // The chip that opened the dialog is gone, so focus would fall back to the top of the page.
          requestAnimationFrame(() => heading.current?.focus());
        }}
      />
    </>
  );
}

function dayLabel(d: Date) {
  return d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
}

function EntryChip({ e, onClick, large }: { e: Entry; onClick: () => void; large?: boolean }) {
  const text = e.kind === "planned" ? e.post.text : e.post.hook || e.post.content;
  const time = e.date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  return (
    <button
      type="button"
      draggable={e.kind === "planned"}
      onDragStart={(ev) => {
        ev.dataTransfer.setData("text/plain", e.id);
        ev.dataTransfer.effectAllowed = "move";
      }}
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-1.5 rounded-lg px-1.5 text-left transition",
        large ? "py-2 text-[13px]" : "min-h-6 py-1 text-[11.5px] pointer-coarse:min-h-8",
        e.kind === "planned"
          ? "border border-primary/25 bg-surface text-ink hover:border-primary/50 hover:shadow-soft"
          : "bg-accent text-primary-deep hover:bg-[#d1ddcc]",
        e.kind === "planned" && "cursor-grab active:cursor-grabbing",
      )}
      title={text}
    >
      <TargetIcon platform={e.post.platform} className="size-3 shrink-0" />
      <span className="sr-only">
        {e.kind === "planned" ? "Planned" : "Published"} on {e.post.platform === "x" ? "X" : "LinkedIn"},
      </span>
      <span className="shrink-0 tabular-nums text-muted">{time}</span>
      <span className="min-w-0 truncate">{text.split("\n")[0]}</span>
    </button>
  );
}

function EntryDialog({
  entry,
  onClose,
  onRemoved,
}: {
  entry: Entry | null;
  onClose: () => void;
  onRemoved: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <Dialog
        open={!!entry}
        onClose={onClose}
        title={entry?.kind === "published" ? "Published post" : "Planned post"}
        description={
          entry
            ? entry.date.toLocaleString(undefined, {
                weekday: "long",
                month: "long",
                day: "numeric",
                hour: "numeric",
                minute: "2-digit",
              })
            : undefined
        }
      >
        {entry ? (
          <EntryBody
            key={entry.id}
            entry={entry}
            onClose={onClose}
            onRemove={() => setConfirming(true)}
          />
        ) : null}
      </Dialog>
      {/* A sibling, not a child: React passes a nested dialog’s close event on to its parent dialog. */}
      <ConfirmDialog
        open={confirming && !!entry}
        title="Remove this post?"
        description={
          entry?.post.creationId
            ? "It comes off your calendar. The draft stays in your Post Library."
            : "It comes off your calendar and its text is deleted. This can’t be undone."
        }
        confirmLabel="Remove"
        onConfirm={() => {
          if (entry) workspace.removePlanned(entry.id);
          setConfirming(false);
          onRemoved();
        }}
        onClose={() => setConfirming(false)}
      />
    </>
  );
}

function EntryBody({ entry, onClose, onRemove }: { entry: Entry; onClose: () => void; onRemove: () => void }) {
  const toast = useToast();
  const [when, setWhen] = useState(toLocalInput(entry.date));
  const [invalid, setInvalid] = useState(false);
  const text = entry.kind === "planned" ? entry.post.text : entry.post.content;

  const reschedule = (e: React.FormEvent) => {
    e.preventDefault();
    const d = new Date(when);
    if (Number.isNaN(d.getTime())) return setInvalid(true);
    workspace.movePlanned(entry.id, d.toISOString());
    toast(`Rescheduled for ${d.toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}`);
    onClose();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <TargetIcon platform={entry.post.platform} />
        <Badge tone={entry.kind === "planned" ? "outline" : "green"}>
          {entry.kind === "planned" ? "Planned — not published" : "Logged as published"}
        </Badge>
      </div>
      <p className="thin-scroll max-h-72 overflow-y-auto whitespace-pre-line break-words rounded-2xl border border-line bg-canvas/60 p-4 text-[13.5px] leading-relaxed">
        {text}
      </p>
      {entry.kind === "planned" ? (
        <>
          <form onSubmit={reschedule} noValidate>
            <Label htmlFor="resched">Reschedule</Label>
            <div className="flex gap-2">
              <Input
                id="resched"
                type="datetime-local"
                value={when}
                onChange={(e) => {
                  setWhen(e.target.value);
                  setInvalid(false);
                }}
                aria-invalid={invalid}
                aria-describedby={invalid ? "resched-error" : undefined}
              />
              <Button type="submit" variant="secondary">
                Save
              </Button>
            </div>
            {invalid ? (
              <p id="resched-error" role="alert" className="mt-1.5 text-[12.5px] text-danger">
                Enter a full date and time.
              </p>
            ) : null}
          </form>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
            <Button
              variant="ghost"
              size="sm"
              leading={<Trash2 className="size-3.5" />}
              onClick={onRemove}
            >
              Remove
            </Button>
            <div className="flex gap-2">
              <CopyButton text={text} label="Copy post" />
            </div>
          </div>
          <p className="flex items-start gap-2 text-[12px] leading-relaxed text-muted">
            <Send className="mt-0.5 size-3.5 shrink-0" />
            After you post it, log it from your Post Library or the Performance page to track how it does.
          </p>
        </>
      ) : (
        <div className="flex justify-end">
          <CopyButton text={text} />
        </div>
      )}
    </div>
  );
}
