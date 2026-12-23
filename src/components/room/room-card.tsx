"use client";

import type { ReactNode } from "react";
import { MapPin, Sparkles } from "lucide-react";
import { ReelThumb, PlatformGlyph } from "@/components/social/reel-card";
import { categoryMeta } from "@/lib/feed-categories";
import { cn } from "@/lib/utils";
import type { RoomCard as Card } from "./types";

/** A Room member card with explainable compatibility. */
export function RoomCard({ card, actions, topRight, className }: { card: Card; actions?: ReactNode; topRight?: ReactNode; className?: string }) {
  return (
    <article className={cn("overflow-hidden rounded-3xl border border-line bg-surface shadow-soft", className)}>
      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="relative aspect-[4/5] bg-gradient-to-br from-accent to-cream md:aspect-auto md:min-h-[420px]">
          {card.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={card.photoUrl} alt={`${card.displayName}’s photo`} className="absolute inset-0 size-full object-cover" />
          ) : (
            <div aria-hidden className="absolute inset-0 grid place-items-center font-display text-[96px] text-primary/30">
              {Array.from(card.displayName)[0]?.toUpperCase()}
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/70 to-transparent p-5 pt-16 text-[#fbfaf5]">
            <h2 className="break-words font-display text-[34px] leading-none">
              {card.displayName}{" "}
              {card.age ? <span className="ml-1 text-[26px] opacity-90">{card.age}</span> : null}
            </h2>
            {card.city ? (
              <p className="mt-1.5 flex items-center gap-1 text-[13px] opacity-90">
                <MapPin className="size-3.5" />
                {card.city}
              </p>
            ) : null}
          </div>
          {topRight ? <div className="absolute right-3 top-3">{topRight}</div> : null}
        </div>

        <div className="flex flex-col gap-5 p-5 sm:p-6">
          <CompatibilityBlock score={card.compatibility.score} reasons={card.compatibility.reasons} />

          {card.intro ? <p className="whitespace-pre-line break-words text-[14.5px] leading-relaxed text-ink-soft">{card.intro}</p> : null}

          <div className="flex flex-wrap gap-1.5">
            {card.sharedConnectionTypes.map((t) => (
              <span key={t} className="rounded-full bg-ink px-2.5 py-1 text-[11.5px] font-medium capitalize text-[#fbfaf5]">
                {t}
              </span>
            ))}
            {card.interests.map((k) => {
              const c = categoryMeta(k);
              return c ? (
                <span key={k} className="inline-flex items-center gap-1 rounded-full bg-cream px-2.5 py-1 text-[11.5px] text-ink-soft">
                  <span className="size-1.5 rounded-full" style={{ background: c.color }} />
                  {c.short}
                </span>
              ) : null;
            })}
            {card.hobbies.map((h) => (
              <span key={h} className="rounded-full border border-line px-2.5 py-1 text-[11.5px] text-muted">
                {h}
              </span>
            ))}
          </div>

          {card.favorites.length ? (
            <div>
              <p className="mb-2 text-[12px] font-medium uppercase tracking-[0.1em] text-faint">Favourite saves</p>
              <div className="grid grid-cols-3 gap-2">
                {card.favorites.slice(0, 6).map((f) => (
                  <a
                    key={f.bookmarkId}
                    href={f.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group relative block aspect-[4/5] overflow-hidden rounded-xl bg-cream"
                    title={`${f.title ?? "Saved post"}${f.creatorName ? ` — ${f.creatorName}` : ""}`}
                  >
                    <span className="sr-only">{f.title ?? "Saved post"}, opens in a new tab: </span>
                    <ReelThumb reel={f} />
                    <span className="absolute inset-x-0 bottom-0 flex items-center gap-1 truncate bg-ink/65 px-1.5 py-1 text-[10.5px] text-[#fbfaf5]">
                      <PlatformGlyph platform={f.platform} className="size-3" />
                      <span className="truncate">{f.creatorName ?? (f.platform === "youtube" ? "YouTube" : "Instagram")}</span>
                    </span>
                  </a>
                ))}
              </div>
            </div>
          ) : null}

          {actions ? <div className="mt-auto pt-1">{actions}</div> : null}
        </div>
      </div>
    </article>
  );
}

export function CompatibilityBlock({ score, reasons, compact }: { score: number; reasons: string[]; compact?: boolean }) {
  return (
    <div className={cn("rounded-2xl border border-line bg-canvas", compact ? "p-3" : "p-4")}>
      <div className="flex items-center gap-3">
        <div className="relative grid size-12 shrink-0 place-items-center">
          <svg aria-hidden viewBox="0 0 36 36" className="absolute inset-0 -rotate-90">
            <circle cx="18" cy="18" r="15.5" fill="none" stroke="var(--color-line)" strokeWidth="3" />
            <circle
              cx="18"
              cy="18"
              r="15.5"
              fill="none"
              stroke="var(--color-primary)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray={`${(score / 100) * 97.4} 97.4`}
            />
          </svg>
          <span className="text-[13px] font-semibold tabular-nums text-ink">
            {score}
            <span className="sr-only">% in common</span>
          </span>
        </div>
        <div>
          <p className="flex items-center gap-1.5 text-[13.5px] font-medium text-ink">
            <Sparkles className="size-3.5 text-sage" />
            Why you might click
          </p>
          <p className="text-[12px] text-muted">Based only on what you’ve both chosen to share.</p>
        </div>
      </div>
      {reasons.length ? (
        <ul className="mt-3 space-y-1">
          {reasons.map((r) => (
            <li key={r} className="flex gap-2 text-[13px] text-ink-soft">
              <span className="mt-[7px] size-1 shrink-0 rounded-full bg-sage" />
              {r}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-[13px] text-muted">Not much in common on paper yet — sometimes that’s the fun part.</p>
      )}
    </div>
  );
}
