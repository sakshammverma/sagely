import type { ReactNode } from "react";
import { ExternalLink } from "lucide-react";
import { InstagramIcon, YouTubeIcon } from "@/components/ui/platform-icons";
import { categoryMeta } from "@/lib/feed-categories";
import type { ReelDTO } from "@/lib/social-types";
import { cn } from "@/lib/utils";

/**
 * A saved reel. We never host or embed-download the video: the card links to
 * the original post and always shows the creator + platform attribution.
 */
export function ReelCard({
  reel,
  actions,
  footer,
  showNote = true,
  className,
  as: Heading = "h3",
}: {
  reel: ReelDTO;
  /** Overlay controls (top-right), e.g. a menu button. */
  actions?: ReactNode;
  footer?: ReactNode;
  showNote?: boolean;
  className?: string;
  /** Use "h2" when the cards sit directly under the page title. */
  as?: "h2" | "h3";
}) {
  const cat = categoryMeta(reel.category);
  const vertical = reel.kind === "reel" || reel.kind === "short";
  return (
    <article className={cn("group relative flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-soft", className)}>
      <a
        href={reel.url}
        target="_blank"
        rel="noopener noreferrer"
        className={cn("relative block overflow-hidden bg-cream", vertical ? "aspect-[4/5]" : "aspect-video")}
      >
        <ReelThumb reel={reel} />
        <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-ink/75 px-2 py-0.5 text-[11px] font-medium text-[#fbfaf5] backdrop-blur">
          Open original
          <span className="sr-only">
            {" "}
            on {reel.platform === "youtube" ? "YouTube" : "Instagram"}: {reel.title ?? "saved post"}
          </span>
          <ExternalLink className="size-3" aria-hidden />
        </span>
      </a>
      {actions ? <div className="absolute right-2 top-2 flex gap-1">{actions}</div> : null}
      <div className="flex flex-1 flex-col gap-1.5 p-3.5">
        <div className="flex items-center gap-1.5 text-[11.5px] text-muted">
          <PlatformGlyph platform={reel.platform} />
          <span className="truncate">{reel.creatorName ? reel.creatorName : reel.platform === "youtube" ? "YouTube" : "Instagram"}</span>
          {cat ? (
            <span className="ml-auto inline-flex shrink-0 items-center gap-1">
              <span className="size-1.5 rounded-full" style={{ background: cat.color }} />
              {cat.short}
            </span>
          ) : null}
        </div>
        <Heading className="line-clamp-2 break-words text-[14px] font-medium leading-snug text-ink">{reel.title ?? "Untitled save"}</Heading>
        {showNote && reel.note ? <p className="line-clamp-3 break-words text-[13px] leading-relaxed text-ink-soft">“{reel.note}”</p> : null}
        {reel.tags.length ? (
          <div className="flex flex-wrap gap-1 pt-0.5">
            {reel.tags.slice(0, 4).map((t) => (
              <span key={t} className="rounded-full bg-cream px-2 py-0.5 text-[11px] text-muted">
                #{t}
              </span>
            ))}
          </div>
        ) : null}
        {footer ? <div className="mt-auto pt-2">{footer}</div> : null}
      </div>
    </article>
  );
}

export function ReelThumb({ reel, className }: { reel: Pick<ReelDTO, "thumbnailUrl" | "platform" | "title">; className?: string }) {
  if (reel.thumbnailUrl) {
    return (
      // Platform thumbnails expire; the glyph shows through when the image can't load.
      <span className={cn("relative grid size-full place-items-center overflow-hidden bg-gradient-to-br from-accent to-cream", className)}>
        <PlatformGlyph platform={reel.platform} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={reel.thumbnailUrl}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          className="absolute inset-0 size-full object-cover transition duration-500 group-hover:scale-[1.02]"
        />
      </span>
    );
  }
  return (
    <div className={cn("@container grid size-full place-items-center bg-gradient-to-br from-accent to-cream", className)}>
      <div className="flex flex-col items-center gap-2 px-2 text-center text-muted">
        <PlatformGlyph platform={reel.platform} />
        <span className="hidden text-[11.5px] @[9rem]:block">Preview unavailable — opens on {reel.platform === "youtube" ? "YouTube" : "Instagram"}</span>
      </div>
    </div>
  );
}

export function PlatformGlyph({ platform, className }: { platform: ReelDTO["platform"]; className?: string }) {
  return platform === "youtube" ? (
    <YouTubeIcon className={cn("size-3.5 shrink-0 text-[#c4302b]", className)} />
  ) : (
    <InstagramIcon className={cn("size-3.5 shrink-0 text-[#c13584]", className)} />
  );
}
