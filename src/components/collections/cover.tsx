import { FolderHeart } from "lucide-react";
import type { CoverStyle } from "@/components/feed/types";
import { cn } from "@/lib/utils";

export const COVER_STYLE_CLASSES: Record<CoverStyle, string> = {
  forest: "bg-primary text-[#fbfaf5]",
  cream: "bg-cream text-ink",
  sage: "bg-sage text-[#fbfaf5]",
  ink: "bg-ink text-[#f5f1e8]",
};

/** Collection cover: a chosen/latest thumbnail, or the palette style with the name set in serif. */
export function CollectionCover({
  name,
  coverUrl,
  coverStyle,
  className,
  large,
}: {
  name: string;
  coverUrl: string | null;
  coverStyle: CoverStyle;
  className?: string;
  large?: boolean;
}) {
  if (coverUrl) {
    return (
      <div className={cn("relative overflow-hidden bg-cream", className)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={coverUrl} alt="" referrerPolicy="no-referrer" loading="lazy" className="size-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink/45 via-transparent to-transparent" />
      </div>
    );
  }
  return (
    <div className={cn("relative flex flex-col justify-between overflow-hidden p-4", COVER_STYLE_CLASSES[coverStyle], className)}>
      <FolderHeart className="size-5 opacity-60" />
      <p className={cn("line-clamp-2 font-display leading-[1.05] tracking-tight", large ? "text-[40px]" : "text-[26px]")}>{name}</p>
    </div>
  );
}
