"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  CalendarRange,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  Globe2,
  Loader2,
  Lock,
  RefreshCw,
  Share2,
  Sparkles,
  Trash2,
} from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { useMe } from "@/components/app/me";
import { Button, LinkButton } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { LoadError } from "@/components/ui/load-error";
import { Badge, Card, EmptyState, fieldClass } from "@/components/ui/primitives";
import { Segmented, Switch, onRadioKeyDown } from "@/components/ui/interactive";
import { useToast } from "@/components/ui/toast";
import { ReelThumb } from "@/components/social/reel-card";
import { getJson, postJson, requestJson } from "@/lib/api";
import { cn } from "@/lib/utils";
import { CardImage } from "./card-image";
import {
  CARD_LABELS,
  THEMES,
  rangeLabel,
  weekLabel,
  type CardName,
  type OwnerRecapPayload,
  type RecapListResponse,
  type RecapTheme,
} from "./types";

type Format = "story" | "feed";
type Payload = OwnerRecapPayload;

function tzOffset() {
  return new Date().getTimezoneOffset();
}

export function RecapStudio() {
  const me = useMe();
  if (me.loading) return <StudioSkeleton />;
  if (!me.data) {
    return (
      <>
        <Header />
        <LoadError title="Couldn’t check your account" message="Check your connection and try again." onRetry={me.refresh} />
      </>
    );
  }
  if (!me.data.user) {
    return (
      <>
        <Header />
        <Card>
          <EmptyState
            icon={<CalendarRange className="size-5" />}
            title="Sign in to see your week in reels"
            description="Recaps are built from the reels you save and log in My Feed. Sign in to start collecting."
            action={<LinkButton href="/sign-in?next=/app/recap">Sign in</LinkButton>}
          />
        </Card>
      </>
    );
  }
  return <SignedInStudio />;
}

function Header() {
  return (
    <PageHeader
      eyebrow={<Badge tone="sage">Weekly recap</Badge>}
      title="Your week in reels"
      description="A snapshot of what caught your eye, built only from what you saved and logged. Private until you publish it."
    />
  );
}

function StudioSkeleton() {
  return (
    <>
      <Header />
      <div className="skeleton mb-6 h-9 w-28 rounded-full" />
      <WorkspaceSkeleton />
    </>
  );
}

function WorkspaceSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="skeleton h-28 rounded-3xl" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="skeleton h-[520px] rounded-3xl" />
        <div className="skeleton h-[520px] rounded-3xl" />
      </div>
    </div>
  );
}

function SignedInStudio() {
  const toast = useToast();
  const [list, setList] = useState<RecapListResponse | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [week, setWeek] = useState<string | null>(null);
  // Keyed by recap id, so an answer for one week can't replace the week being viewed.
  const [payloads, setPayloads] = useState<Record<string, Payload>>({});
  const [recapError, setRecapError] = useState<{ id: string; message: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [generatingWeek, setGeneratingWeek] = useState<string | null>(null);
  const [emptyNote, setEmptyNote] = useState<{ week: string; message: string } | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    getJson<RecapListResponse>(`/api/recaps?tz=${tzOffset()}`, ctrl.signal).then((res) => {
      if (ctrl.signal.aborted) return;
      if (!res.ok) return setListError(res.error.message);
      setList(res);
      setListError(null);
      setWeek((w) => w ?? res.currentWeek);
    });
    return () => ctrl.abort();
  }, [attempt]);

  const existing = useMemo(() => list?.recaps.find((r) => r.weekStart === week) ?? null, [list, week]);
  const activity = useMemo(() => list?.activeWeeks.find((w) => w.weekStart === week) ?? null, [list, week]);

  const existingId = existing?.id ?? null;
  const shown = existingId ? (payloads[existingId] ?? null) : null;
  const needsLoad = existingId !== null && !shown;

  const storePayload = (p: Payload) => setPayloads((all) => ({ ...all, [p.recap.id]: p }));
  const forgetWeek = (w: string) => setList((l) => l && { ...l, recaps: l.recaps.filter((r) => r.weekStart !== w) });
  // Quietly re-reads the week list; what's on screen is already up to date.
  const refreshList = () =>
    getJson<RecapListResponse>(`/api/recaps?tz=${tzOffset()}`).then((res) => {
      if (res.ok) setList(res);
    });

  // Load the stored recap for the selected week.
  useEffect(() => {
    if (!existingId || !needsLoad) return;
    const ctrl = new AbortController();
    getJson<Payload>(`/api/recaps/${existingId}`, ctrl.signal).then((res) => {
      if (ctrl.signal.aborted) return;
      if (res.ok) {
        setPayloads((all) => ({ ...all, [existingId]: res }));
        setRecapError(null);
      } else setRecapError({ id: existingId, message: res.error.message });
    });
    return () => ctrl.abort();
  }, [existingId, needsLoad, attempt]);

  async function generate() {
    if (!week || generatingWeek) return;
    setGeneratingWeek(week);
    setEmptyNote(null);
    const res = await postJson<({ empty: true; message: string } | ({ empty: false; refreshed: boolean } & Payload))>(
      "/api/recaps",
      { weekStart: week, tzOffsetMinutes: tzOffset() },
    );
    setGeneratingWeek(null);
    if (!res.ok) return toast(res.error.message, "error");
    if (res.empty) {
      setEmptyNote({ week, message: res.message });
      forgetWeek(week);
      void refreshList();
      return;
    }
    storePayload(res);
    const { id, weekStart, visibility, totals, updatedAt } = res.recap;
    setList((l) => l && { ...l, recaps: [{ id, weekStart, visibility, totals, updatedAt }, ...l.recaps.filter((r) => r.id !== id)] });
    void refreshList();
    toast(res.refreshed ? "Recap updated with your latest activity." : "This week is final — showing the saved snapshot.", res.refreshed ? "success" : "info");
  }

  const weeks = useMemo(() => {
    if (!list) return [];
    const set = new Set<string>([list.currentWeek, ...list.activeWeeks.map((w) => w.weekStart), ...list.recaps.map((r) => r.weekStart)]);
    return [...set].sort((a, b) => b.localeCompare(a)).slice(0, 16);
  }, [list]);

  if (listError) {
    return (
      <>
        <Header />
        <LoadError
          title="Couldn’t load your recaps"
          message={listError}
          onRetry={() => {
            setListError(null);
            setAttempt((n) => n + 1);
          }}
        />
      </>
    );
  }
  if (!list || !week) return <StudioSkeleton />;

  const title = weekLabel(week, list.currentWeek);
  const inSentence = /^(This|Last) week$/.test(title) ? title.toLowerCase() : title;

  return (
    <>
      <Header />
      <div className="mb-6 flex flex-wrap items-center gap-2" role="group" aria-label="Choose a week">
        {weeks.map((w) => {
          const has = list.recaps.some((r) => r.weekStart === w);
          return (
            <button
              key={w}
              type="button"
              aria-pressed={w === week}
              onClick={() => setWeek(w)}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium transition",
                w === week ? "border-primary bg-primary text-[#fbfaf5]" : "border-line bg-surface text-ink-soft hover:border-line-strong",
              )}
            >
              {weekLabel(w, list.currentWeek)}
              {has ? (
                <>
                  <Check className="size-3.5 opacity-80" aria-hidden />
                  <span className="sr-only">(recap saved)</span>
                </>
              ) : null}
            </button>
          );
        })}
      </div>

      {existing && !shown ? (
        recapError?.id === existing.id ? (
          <LoadError
            title="Couldn’t load this recap"
            message={recapError.message}
            onRetry={() => {
              setRecapError(null);
              setAttempt((n) => n + 1);
            }}
          />
        ) : (
          <WorkspaceSkeleton />
        )
      ) : shown ? (
        <RecapWorkspace
          key={shown.recap.id}
          payload={shown}
          weekTitle={title}
          generating={generatingWeek !== null}
          onRefresh={generate}
          onChange={storePayload}
          onDeleted={() => {
            forgetWeek(shown.recap.weekStart);
            void refreshList();
          }}
        />
      ) : (
        <Card>
          <EmptyState
            icon={<CalendarRange className="size-5" />}
            title={activity ? `${title}: ready to recap` : `Nothing to recap for ${inSentence}`}
            description={
              (emptyNote?.week === week ? emptyNote.message : null) ??
              (activity
                ? `${activity.saves} ${activity.saves === 1 ? "save" : "saves"} and ${activity.logs} ${activity.logs === 1 ? "log" : "logs"} between ${rangeLabel(week)}. Generate a recap to see your stats and shareable cards.`
                : "Recaps only use real activity. Save or log a few reels in My Feed and come back.")
            }
            action={
              activity ? (
                <Button onClick={generate} loading={generatingWeek !== null} leading={<Sparkles className="size-4" />}>
                  Generate recap
                </Button>
              ) : (
                <LinkButton href="/app/feed" variant="secondary">
                  Go to My Feed
                </LinkButton>
              )
            }
          />
        </Card>
      )}
    </>
  );
}

/* ── Workspace for one recap ─────────────────────────────── */

function RecapWorkspace({
  payload,
  weekTitle,
  generating,
  onRefresh,
  onChange,
  onDeleted,
}: {
  payload: Payload;
  weekTitle: string;
  generating: boolean;
  onRefresh: () => void;
  onChange: (p: Payload) => void;
  onDeleted: () => void;
}) {
  const toast = useToast();
  const { recap } = payload;
  const [format, setFormat] = useState<Format>("story");
  const [view, setView] = useState<"owner" | "public">("owner");
  const [saving, setSaving] = useState(false);
  const [summarizing, setSummarizing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busyCard, setBusyCard] = useState<string | null>(null);
  const [copyFailed, setCopyFailed] = useState(false);

  const cards = view === "owner" ? payload.cards : payload.publicCards;
  const blockedReason = payload.privacy.profilePrivate
    ? "Your profile is private, so nobody else can open this recap."
    : !payload.privacy.recapsPublic
      ? "Public recaps are turned off in your privacy settings."
      : null;
  const version = encodeURIComponent(recap.updatedAt);

  function cardSrc(card: CardName) {
    return `/api/recaps/${recap.id}/card?card=${card}&format=${format}&v=${version}${view === "public" ? "&view=public" : ""}`;
  }

  // Controls stay enabled while saving (disabling would drop keyboard focus), so extra changes are ignored here.
  async function patch(body: Record<string, unknown>, msg?: string) {
    if (saving) return;
    setSaving(true);
    const res = await requestJson<Payload>("PATCH", `/api/recaps/${recap.id}`, body);
    setSaving(false);
    if (!res.ok) return toast(res.error.message, "error");
    onChange(res);
    if (msg) toast(msg);
  }

  async function logAsset(card: CardName | "all", action: "download" | "share" | "copy_link") {
    void postJson(`/api/recaps/${recap.id}/asset`, { card, format, action });
  }

  async function fetchCard(card: CardName) {
    const res = await fetch(cardSrc(card), { cache: "no-store" });
    if (!res.ok) throw new Error("render");
    return res.blob();
  }

  async function download(card: CardName) {
    if (busyCard) return;
    setBusyCard(`download-${card}`);
    try {
      const blob = await fetchCard(card);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `week-in-reels-${recap.weekStart}-${card}-${format}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      logAsset(card, "download");
    } catch {
      toast("Couldn’t render that card. Try again.", "error");
    } finally {
      setBusyCard(null);
    }
  }

  async function share(card: CardName) {
    if (busyCard) return;
    setBusyCard(`share-${card}`);
    try {
      const blob = await fetchCard(card);
      const file = new File([blob], `week-in-reels-${card}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: "My week in reels" });
        logAsset(card, "share");
        return;
      }
      if (recap.visibility === "public" && !blockedReason) {
        await copyLink();
        return;
      }
      toast("This browser can’t share images directly — download the card instead.", "info");
    } catch (err) {
      if ((err as Error)?.name !== "AbortError") toast("Sharing didn’t work. Try downloading the card.", "error");
    } finally {
      setBusyCard(null);
    }
  }

  const publicUrl = `${window.location.origin}/r/${recap.id}`;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(publicUrl);
      toast("Public link copied.");
      setCopyFailed(false);
      logAsset("all", "copy_link");
    } catch {
      setCopyFailed(true);
      toast("Couldn’t copy — select the link under Sharing and copy it manually.", "error");
    }
  }

  async function summarize() {
    setSummarizing(true);
    const res = await postJson<Payload>(`/api/recaps/${recap.id}/summary`, {});
    setSummarizing(false);
    if (!res.ok) return toast(res.error.message, res.error.code === "not_configured" ? "info" : "error");
    onChange(res);
    toast("Summary written.");
  }

  async function remove() {
    const res = await requestJson("DELETE", `/api/recaps/${recap.id}`);
    if (!res.ok) return toast(res.error.message, "error");
    setConfirmDelete(false);
    toast("Recap deleted.");
    onDeleted();
  }

  const hidden = new Set(payload.items.filter((i) => i.hiddenInRecap).map((i) => i.bookmarkId));
  function toggleHidden(id: string) {
    const next = new Set(hidden);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    patch({ hiddenBookmarkIds: [...next] });
  }

  const stats = [
    { label: recap.totals.items === 1 ? "reel caught your eye" : "reels caught your eye", value: recap.totals.items },
    { label: recap.totals.saves === 1 ? "new save" : "new saves", value: recap.totals.saves },
    { label: "logged in My Feed", value: recap.totals.logs },
    { label: `active ${recap.totals.activeDays === 1 ? "day" : "days"} · ${recap.streakAtEnd}-day streak`, value: recap.totals.activeDays },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label} className="p-4 sm:p-5">
            <div className="font-display text-[40px] leading-none text-ink">{s.value}</div>
            <div className="mt-2 text-[12.5px] leading-snug text-muted">{s.label}</div>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* Cards */}
        <Card className="min-w-0 p-4 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-semibold text-ink">Shareable cards</h2>
              <p className="text-[12.5px] text-muted">
                {weekTitle} · {rangeLabel(recap.weekStart)}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Segmented
                size="sm"
                ariaLabel="Card format"
                value={format}
                onChange={setFormat}
                options={[
                  { value: "story", label: "Story 9:16" },
                  { value: "feed", label: "Feed 4:5" },
                ]}
              />
              <Segmented
                size="sm"
                ariaLabel="Preview as"
                value={view}
                onChange={setView}
                options={[
                  { value: "owner", label: "My cards" },
                  { value: "public", label: "Public view" },
                ]}
              />
            </div>
          </div>
          {view === "public" ? (
            <p className="mb-4 rounded-xl bg-cream px-3 py-2 text-[12.5px] leading-relaxed text-ink-soft">
              This is exactly what visitors see on your public recap: your stats and category mix, plus only saves that are in a
              public collection ({payload.publicItemCount} this week). Hidden items never appear.
            </p>
          ) : (
            <p className="mb-4 text-[12.5px] leading-relaxed text-muted">
              Cards you download include every save you haven’t hidden below. Videos stay on their original platforms; cards show
              titles and creator credit only.
            </p>
          )}
          <div className="thin-scroll -mx-1 flex snap-x snap-mandatory gap-4 overflow-x-auto px-1 pb-3">
            {cards.map((card) => (
              <figure key={`${card}-${format}-${view}`} className="w-[230px] shrink-0 snap-start sm:w-[260px]">
                <div
                  className={cn(
                    "overflow-hidden rounded-2xl border border-line bg-cream shadow-soft",
                    format === "story" ? "aspect-[9/16]" : "aspect-[4/5]",
                  )}
                >
                  <CardImage src={cardSrc(card)} alt={`${CARD_LABELS[card]} card`} />
                </div>
                <figcaption className="mt-2 flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-medium text-ink-soft">{CARD_LABELS[card]}</span>
                  <span className="flex gap-1">
                    <Button size="icon-sm" variant="ghost" aria-label={`Download ${CARD_LABELS[card]}`} aria-busy={busyCard === `download-${card}`} onClick={() => download(card)}>
                      {busyCard === `download-${card}` ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
                    </Button>
                    <Button size="icon-sm" variant="ghost" aria-label={`Share ${CARD_LABELS[card]}`} aria-busy={busyCard === `share-${card}`} onClick={() => share(card)}>
                      {busyCard === `share-${card}` ? <Loader2 className="size-4 animate-spin" /> : <Share2 className="size-4" />}
                    </Button>
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>

          {recap.categories.length ? (
            <div className="mt-4 border-t border-line pt-5">
              <h3 className="mb-3 text-[13px] font-semibold text-ink">Category mix</h3>
              <ul className="space-y-2.5">
                {recap.categories.map((c) => (
                  <li key={c.key ?? "none"} className="text-[13px]">
                    <div className="mb-1 flex justify-between text-ink-soft">
                      <span>{c.label}</span>
                      <span className="tabular-nums">
                        {c.pct}% · {c.count}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-cream">
                      <div className="h-full rounded-full" style={{ width: `${Math.max(2, c.pct)}%`, background: c.color }} />
                    </div>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-[12px] text-muted">
                Based on the categories you chose when saving. <span className="font-medium text-ink-soft">{recap.personality.title}</span> —{" "}
                {recap.personality.line}
              </p>
            </div>
          ) : null}
        </Card>

        {/* Controls */}
        <div className="space-y-4">
          <Card className="space-y-4 p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-ink">Sharing</h2>
              {recap.visibility === "public" && !blockedReason ? (
                <Badge tone="green" dot>
                  <Globe2 className="size-3" /> Public
                </Badge>
              ) : (
                <Badge tone="neutral">
                  <Lock className="size-3" /> Private
                </Badge>
              )}
            </div>
            <Switch
              checked={recap.visibility === "public"}
              onChange={(v) =>
                patch({ visibility: v ? "public" : "private" }, !v ? "Recap is private again." : blockedReason ? undefined : "Recap published.")
              }
              label="Publish publicly"
              description="Anyone with the link can view it, and it can appear on your profile."
            />
            {recap.visibility === "public" && blockedReason ? (
              <p role="status" className="rounded-xl border border-warn/30 bg-warn-soft px-3 py-2 text-[12.5px] leading-relaxed text-warn">
                {blockedReason}{" "}
                <Link href="/app/profile" className="font-medium underline underline-offset-2">
                  Privacy settings
                </Link>
              </p>
            ) : null}
            {recap.visibility === "public" && !blockedReason ? (
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" className="flex-1" leading={<Copy className="size-3.5" />} onClick={copyLink}>
                  Copy public link
                </Button>
                <LinkButton size="sm" variant="ghost" href={`/r/${recap.id}`} target="_blank">
                  Open
                </LinkButton>
              </div>
            ) : null}
            {copyFailed && recap.visibility === "public" && !blockedReason ? (
              <input
                readOnly
                value={publicUrl}
                onFocus={(e) => e.currentTarget.select()}
                aria-label="Public link"
                className={cn(fieldClass, "h-10 font-mono text-[12.5px]")}
              />
            ) : null}
            <Switch
              checked={recap.showIdentity}
              onChange={(v) => patch({ showIdentity: v })}
              label="Show my name and photo"
              description="Off = cards and the public page are anonymous."
            />
            <div>
              <div className="mb-2 text-[13.5px] font-medium text-ink">Card theme</div>
              <div className="flex gap-2" role="radiogroup" aria-label="Card theme" onKeyDown={onRadioKeyDown}>
                {THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="radio"
                    aria-checked={recap.theme === t.id}
                    aria-label={t.label}
                    title={t.label}
                    tabIndex={recap.theme === t.id ? 0 : -1}
                    data-locked // choosing saves, so arrow keys only move focus
                    onClick={() => patch({ theme: t.id as RecapTheme })}
                    className={cn(
                      "grid size-10 place-items-center rounded-xl border-2 text-[13px] font-display transition",
                      recap.theme === t.id ? "border-primary ring-2 ring-primary/20" : "border-line hover:border-line-strong",
                    )}
                    style={{ background: t.bg, color: t.fg }}
                  >
                    Aa
                  </button>
                ))}
              </div>
            </div>
          </Card>

          <Card className="space-y-3 p-5">
            <h2 className="text-[15px] font-semibold text-ink">AI summary</h2>
            {recap.summary ? (
              <blockquote className="font-display text-[19px] leading-snug text-ink">“{recap.summary}”</blockquote>
            ) : (
              <p className="text-[12.5px] leading-relaxed text-muted">
                Optional. A short, playful write-up based only on your category mix and public saves — never on anything personal.
              </p>
            )}
            <Button size="sm" variant="secondary" loading={summarizing} leading={<Sparkles className="size-3.5" />} onClick={summarize}>
              {recap.summary ? "Rewrite summary" : "Write a summary"}
            </Button>
          </Card>

          <Card className="space-y-2 p-5">
            <Button
              size="sm"
              variant="secondary"
              className="w-full"
              loading={generating}
              disabled={!payload.canRefresh}
              leading={<RefreshCw className="size-3.5" />}
              onClick={onRefresh}
            >
              {payload.canRefresh ? "Refresh with latest activity" : "Week finished — snapshot is final"}
            </Button>
            <Button size="sm" variant="ghost" className="w-full" leading={<Trash2 className="size-3.5" />} onClick={() => setConfirmDelete(true)}>
              Delete this recap
            </Button>
          </Card>
        </div>
      </div>

      <Card className="p-4 sm:p-6">
        <h2 className="text-[15px] font-semibold text-ink">What’s in this recap</h2>
        <p className="mb-4 text-[12.5px] text-muted">Hide anything you’d rather not include. Hidden items are left out of every card and the public page.</p>
        <ul className="divide-y divide-line">
          {payload.items.map((it) => (
            <li key={it.bookmarkId} className="flex items-center gap-3 py-3">
              <a
                href={it.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open on ${it.platform === "youtube" ? "YouTube" : "Instagram"}: ${it.title ?? "saved post"}`}
                className={cn("group block size-14 shrink-0 overflow-hidden rounded-xl bg-cream", it.hiddenInRecap && "opacity-45")}
              >
                <ReelThumb reel={it} />
              </a>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13.5px] font-medium text-ink">{it.title ?? "Untitled save"}</div>
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11.5px] text-muted">
                  <span>
                    {it.creatorName ?? (it.platform === "youtube" ? "YouTube" : "Instagram")} · {it.platform === "youtube" ? "YouTube" : "Instagram"}
                  </span>
                  {it.logCount ? <span>· logged {it.logCount}×</span> : null}
                  {it.hiddenInRecap ? <Badge tone="warn">Hidden from recap</Badge> : null}
                  {it.hiddenOnProfile ? (
                    <Badge tone="neutral">Hidden on profile</Badge>
                  ) : it.isPublic ? (
                    <Badge tone="green">In a public collection</Badge>
                  ) : (
                    <Badge tone="outline">Private · not on public page</Badge>
                  )}
                </div>
              </div>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={`${it.hiddenInRecap ? "Include in recap" : "Hide from recap"}: ${it.title ?? "Untitled save"}`}
                title={it.hiddenInRecap ? "Include in recap" : "Hide from recap"}
                onClick={() => toggleHidden(it.bookmarkId)}
              >
                {it.hiddenInRecap ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </Button>
            </li>
          ))}
        </ul>
      </Card>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this recap?"
        description="Its public link stops working. Your saves stay in My Feed."
        confirmLabel="Delete recap"
        onConfirm={remove}
        onClose={() => setConfirmDelete(false)}
      />
    </div>
  );
}
