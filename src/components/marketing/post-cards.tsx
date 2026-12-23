import { Heart, MessageCircle, Play, Repeat2, Send, ThumbsUp } from "lucide-react";
import { LinkedInIcon, SagelyMark, SourceIcon, XIcon } from "@/components/ui/platform-icons";
import type { SampleSource } from "@/lib/sample-content";
import { cn } from "@/lib/utils";

/* Visual building blocks shared by the hero preview and the interactive demo. */

export function SampleThumb({
  sample,
  className,
  size = "md",
}: {
  sample: SampleSource;
  className?: string;
  size?: "sm" | "md";
}) {
  const vertical = sample.platform === "instagram";
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-xl",
        size === "sm" ? "aspect-[16/10]" : vertical ? "aspect-[4/5]" : "aspect-video",
        className,
      )}
      style={{ background: sample.thumb.bg, color: sample.thumb.fg }}
      aria-hidden
    >
      <div
        className="absolute inset-0 opacity-[0.12]"
        style={{
          backgroundImage: `radial-gradient(circle at 1px 1px, ${sample.thumb.fg} 1px, transparent 0)`,
          backgroundSize: "14px 14px",
        }}
      />
      <div className="absolute -right-6 -top-10 size-36 rounded-full opacity-20" style={{ background: sample.thumb.fg }} />
      <div className={cn("absolute inset-x-0 bottom-0", size === "sm" ? "p-2.5" : "p-3.5")}>
        <p
          className={cn(
            "font-display leading-[1.02] tracking-tight",
            size === "sm" ? "text-[15px] sm:text-[17px]" : "text-[24px] sm:text-[26px]",
          )}
        >
          {sample.thumb.caption}
        </p>
      </div>
      {/* Kept clear of the caption, which can take two lines. */}
      <div
        className={cn(
          "absolute grid place-items-center rounded-full bg-white/85 text-ink shadow-lift",
          size === "sm" ? "left-2.5 top-2.5 size-6" : "left-1/2 top-[30%] size-10 -translate-x-1/2 -translate-y-1/2",
        )}
      >
        <Play className={size === "sm" ? "ml-px size-3 fill-current" : "ml-0.5 size-4 fill-current"} />
      </div>
      <span className="absolute right-2.5 top-2.5 rounded-md bg-black/45 px-1.5 py-0.5 font-mono text-[10.5px] text-white">
        {sample.duration}
      </span>
    </div>
  );
}

export function SourceCard({ sample, className }: { sample: SampleSource; className?: string }) {
  return (
    <div className={cn("rounded-2xl border border-line bg-surface p-3 shadow-lift", className)}>
      <SampleThumb sample={sample} />
      <div className="mt-3 flex items-start gap-2.5 px-0.5">
        <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-cream">
          <SourceIcon platform={sample.platform} className="size-3.5" />
        </span>
        <div className="min-w-0">
          <p className="line-clamp-2 text-[13px] font-semibold leading-snug text-ink">{sample.title}</p>
          <p className="mt-0.5 truncate text-[11.5px] text-muted">{sample.creator}</p>
        </div>
      </div>
    </div>
  );
}

function Avatar({ label }: { label: string }) {
  return (
    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-sage text-[13px] font-semibold text-surface">
      {label.charAt(0).toUpperCase()}
    </span>
  );
}

export function LinkedInCard({
  author,
  headline = "Founder · Writing about building in public",
  hook,
  body,
  hashtags = [],
  clamp,
  className,
  footer = true,
}: {
  author: string;
  headline?: string;
  hook: string;
  body?: string;
  hashtags?: string[];
  clamp?: boolean;
  className?: string;
  footer?: boolean;
}) {
  return (
    <div className={cn("rounded-2xl border border-line bg-surface shadow-lift", className)}>
      <div className="flex items-center gap-2.5 px-4 pt-4">
        <Avatar label={author} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold text-ink">{author}</p>
          <p className="truncate text-[11px] text-muted">{headline}</p>
        </div>
        <LinkedInIcon className="size-4 text-linkedin" />
      </div>
      <div className="px-4 pb-3 pt-3 text-[13px] leading-[1.55] text-ink">
        <p className="whitespace-pre-line font-medium">{hook}</p>
        {body ? (
          <p className={cn("mt-2.5 whitespace-pre-line text-ink-soft", clamp && "line-clamp-4")}>{body}</p>
        ) : null}
        {hashtags.length ? (
          <p className="mt-2.5 text-[12.5px] font-medium text-linkedin">{hashtags.map((h) => `#${h}`).join(" ")}</p>
        ) : null}
      </div>
      {footer ? (
        <div className="flex flex-wrap items-center justify-around gap-x-2 gap-y-1 border-t border-line px-2 py-2 text-[11.5px] font-medium text-muted" aria-hidden>
          <span className="flex items-center gap-1.5"><ThumbsUp className="size-3.5" />Like</span>
          <span className="flex items-center gap-1.5"><MessageCircle className="size-3.5" />Comment</span>
          <span className="flex items-center gap-1.5"><Repeat2 className="size-3.5" />Repost</span>
          <span className="flex items-center gap-1.5"><Send className="size-3.5" />Send</span>
        </div>
      ) : null}
    </div>
  );
}

export function XCard({
  author,
  handle,
  posts,
  className,
  maxPosts,
}: {
  author: string;
  handle: string;
  posts: string[];
  className?: string;
  maxPosts?: number;
}) {
  const shown = maxPosts ? posts.slice(0, maxPosts) : posts;
  return (
    <div className={cn("rounded-2xl border border-line bg-surface p-4 shadow-lift", className)}>
      <ol className="space-y-0">
        {shown.map((p, i) => (
          <li key={i} className="relative flex gap-2.5 pb-4 last:pb-0">
            {i < shown.length - 1 ? (
              <span className="absolute left-[17px] top-10 bottom-0 w-px bg-line-strong" aria-hidden />
            ) : null}
            <Avatar label={author} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[12.5px]">
                <span className="truncate font-semibold text-ink">{author}</span>
                <span className="truncate text-muted">{handle}</span>
                {i === 0 ? <XIcon className="ml-auto size-3.5 shrink-0 text-x" /> : null}
              </div>
              <p className="mt-1 whitespace-pre-line text-[13px] leading-[1.5] text-ink">{p}</p>
              <div className="mt-2 flex items-center gap-5 text-[11px] text-muted">
                <MessageCircle className="size-3.5" />
                <Repeat2 className="size-3.5" />
                <Heart className="size-3.5" />
                {posts.length > 1 ? <span className="ml-auto tabular-nums">{i + 1}/{posts.length}</span> : null}
              </div>
            </div>
          </li>
        ))}
      </ol>
      {maxPosts && posts.length > maxPosts ? (
        <p className="mt-3 border-t border-line pt-2.5 text-[11.5px] font-medium text-muted">
          + {posts.length - maxPosts} more in thread
        </p>
      ) : null}
    </div>
  );
}

export function QuoteCardVisual({
  headline,
  attribution,
  variant = "forest",
  className,
}: {
  headline: string;
  attribution: string;
  variant?: "forest" | "cream";
  className?: string;
}) {
  const forest = variant === "forest";
  return (
    <div
      className={cn(
        "relative flex aspect-square flex-col justify-between overflow-hidden rounded-2xl p-7 sm:p-9",
        forest ? "bg-primary-deep text-[#efe9dc]" : "border border-line bg-cream text-ink",
        className,
      )}
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage: "radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)",
          backgroundSize: "18px 18px",
        }}
        aria-hidden
      />
      <span className={cn("relative font-display text-[72px] leading-[0.6]", forest ? "text-sage-soft" : "text-sage")}>
        &ldquo;
      </span>
      <p className="relative font-display text-[26px] leading-[1.12] tracking-[-0.01em] sm:text-[32px]">{headline}</p>
      <div className="relative flex items-center justify-between gap-3">
        <span className={cn("text-[12px] font-medium tracking-wide", forest ? "text-sage-soft" : "text-muted")}>
          {attribution}
        </span>
        <SagelyMark className="size-6 opacity-80" />
      </div>
    </div>
  );
}

