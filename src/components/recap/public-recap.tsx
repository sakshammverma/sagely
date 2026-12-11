import Link from "next/link";
import { ExternalLink, Lock } from "lucide-react";
import { Avatar } from "@/components/social/avatar";
import { PlatformGlyph, ReelThumb } from "@/components/social/reel-card";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/primitives";
import { RecapViewBeacon } from "./view-beacon";
import { CARD_LABELS, rangeLabel, type CardName, type ClientRecapView } from "./types";

/** Public recap page body. Input is already privacy-filtered (public mode). */
export function PublicRecap({
  view,
  cards,
  ownerPreview,
  isPublic,
}: {
  view: ClientRecapView;
  cards: CardName[];
  ownerPreview: boolean;
  isPublic: boolean;
}) {
  const v = encodeURIComponent(view.updatedAt);
  const year = view.weekEnd.slice(0, 4);
  const stats = [
    { value: view.totals.items, label: view.totals.items === 1 ? "reel caught their eye" : "reels caught their eye" },
    { value: view.totals.saves, label: view.totals.saves === 1 ? "new save" : "new saves" },
    { value: view.totals.activeDays, label: `active ${view.totals.activeDays === 1 ? "day" : "days"} of 7` },
    { value: view.streakAtEnd, label: `${view.streakAtEnd === 1 ? "day" : "days"} streak` },
  ];
  return (
    <article className="space-y-8">
      {!ownerPreview && view.identity ? <RecapViewBeacon username={view.identity.username} recapId={view.id} /> : null}
      {ownerPreview ? (
        <div className="flex items-start gap-2 rounded-2xl border border-line bg-cream px-4 py-3 text-[13px] leading-relaxed text-ink-soft">
          {isPublic ? null : <Lock className="mt-0.5 size-4 shrink-0" />}
          <span>
            {isPublic ? "This is how visitors see your recap." : "Only you can see this page — the recap is private."}{" "}
            <Link href="/app/recap" className="font-medium text-primary underline-offset-2 hover:underline">
              Edit recap
            </Link>
          </span>
        </div>
      ) : null}

      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[12px] font-medium uppercase tracking-[0.14em] text-muted">
            Week in reels · {rangeLabel(view.weekStart)}, {year}
          </p>
          <h1 className="mt-2 font-display text-[44px] leading-[1.02] tracking-[-0.015em] text-ink sm:text-[56px]">
            {view.personality.title}
          </h1>
          <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-ink-soft">{view.personality.line}</p>
        </div>
        {view.identity ? (
          <Link href={`/u/${view.identity.username}`} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-2.5 pr-4 shadow-soft hover:border-line-strong">
            <Avatar src={view.identity.avatarUrl} name={view.identity.displayName} size={44} />
            <span className="min-w-0">
              <span className="block truncate text-[14px] font-medium text-ink">{view.identity.displayName}</span>
              <span className="block truncate text-[12.5px] text-muted">@{view.identity.username}</span>
            </span>
          </Link>
        ) : null}
      </header>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label} className="p-4 sm:p-5">
            <div className="font-display text-[40px] leading-none text-ink">{s.value}</div>
            <div className="mt-2 text-[12.5px] text-muted">{s.label}</div>
          </Card>
        ))}
      </div>

      {view.summary ? (
        <blockquote className="rounded-3xl border border-line bg-surface p-6 font-display text-[24px] leading-snug text-ink shadow-soft sm:p-8 sm:text-[28px]">
          “{view.summary}”
          <footer className="mt-3 font-sans text-[12px] text-muted">AI-written from this week’s categories and public saves</footer>
        </blockquote>
      ) : null}

      <section>
        <h2 className="mb-3 text-[15px] font-semibold text-ink">Cards</h2>
        <div className="thin-scroll -mx-1 flex snap-x snap-mandatory gap-4 overflow-x-auto px-1 pb-3">
          {cards.map((c) => (
            <figure key={c} className="w-[240px] shrink-0 snap-start sm:w-[280px]">
              <div className="aspect-[4/5] overflow-hidden rounded-2xl border border-line bg-cream shadow-soft">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/recaps/${view.id}/card?card=${c}&format=feed&view=public&v=${v}`}
                  alt={`${CARD_LABELS[c]} card`}
                  loading="lazy"
                  className="size-full object-cover"
                />
              </div>
              <figcaption className="mt-2 text-[12.5px] text-muted">{CARD_LABELS[c]}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {view.categories.length ? (
          <Card className="p-5 sm:p-6">
            <h2 className="mb-4 text-[15px] font-semibold text-ink">What caught their eye</h2>
            <ul className="space-y-3">
              {view.categories.map((c) => (
                <li key={c.key ?? "none"} className="text-[13.5px]">
                  <div className="mb-1 flex justify-between text-ink-soft">
                    <span>{c.label}</span>
                    <span className="tabular-nums">{c.pct}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-cream">
                    <div className="h-full rounded-full" style={{ width: `${Math.max(2, c.pct)}%`, background: c.color }} />
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        ) : null}

        <Card className="p-5 sm:p-6">
          <h2 className="mb-1 text-[15px] font-semibold text-ink">Standout saves</h2>
          <p className="mb-4 text-[12.5px] text-muted">Videos open on their original platform. All credit to the creators.</p>
          {view.items.length ? (
            <ul className="space-y-3">
              {view.items.map((it) => (
                <li key={it.bookmarkId}>
                  <a
                    href={it.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-center gap-3 rounded-2xl p-1.5 transition hover:bg-cream"
                  >
                    <span className="block size-16 shrink-0 overflow-hidden rounded-xl bg-cream">
                      <ReelThumb reel={it} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 text-[13.5px] font-medium text-ink">{it.title ?? "Untitled save"}</span>
                      <span className="mt-0.5 flex items-center gap-1.5 text-[12px] text-muted">
                        <PlatformGlyph platform={it.platform} />
                        {it.creatorName ?? (it.platform === "youtube" ? "YouTube" : "Instagram")}
                      </span>
                    </span>
                    <ExternalLink className="size-4 shrink-0 text-faint group-hover:text-muted" aria-hidden />
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[13px] leading-relaxed text-muted">
              The saves behind this recap are kept private. Only items from public collections are listed here.
            </p>
          )}
          {view.topCreators.length ? (
            <div className="mt-5 border-t border-line pt-4">
              <h3 className="mb-2 text-[12px] font-medium uppercase tracking-[0.12em] text-muted">Creators they kept coming back to</h3>
              <ul className="space-y-1 text-[13.5px] text-ink-soft">
                {view.topCreators.map((c) => (
                  <li key={`${c.platform}:${c.name}`} className="flex items-center gap-1.5">
                    <PlatformGlyph platform={c.platform} /> {c.name}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </Card>
      </div>

      {!ownerPreview ? (
        <Card className="flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-[26px] leading-tight text-ink">Get your own week in reels</h2>
            <p className="mt-1 text-[13.5px] text-muted">Save the reels that catch your eye, organise them into collections, and get a recap every week.</p>
          </div>
          <LinkButton href="/sign-up">Start collecting — free</LinkButton>
        </Card>
      ) : null}
    </article>
  );
}
