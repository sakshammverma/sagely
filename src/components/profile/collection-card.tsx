import Link from "next/link";
import { FolderHeart } from "lucide-react";
import { Avatar } from "@/components/social/avatar";
import { cn } from "@/lib/utils";
import { themeOf } from "./themes";

export type CollectionCardData = {
  name: string;
  slug: string;
  description: string;
  coverStyle: string;
  coverThumbnail: string | null;
  itemCount: number;
  owner: { username: string; displayName: string; avatarUrl: string | null };
};

/** Public collection tile. Links to /u/[username]/[slug]. */
export function CollectionCard({
  collection: c,
  showOwner,
  stat,
  className,
}: {
  collection: CollectionCardData;
  showOwner?: boolean;
  /** Optional real metric, e.g. "12 views this week". */
  stat?: string;
  className?: string;
}) {
  const t = themeOf(c.coverStyle);
  return (
    <Link
      href={`/u/${c.owner.username}/${c.slug}`}
      className={cn(
        "group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-soft transition hover:-translate-y-0.5 hover:shadow-lift",
        className,
      )}
    >
      <div className="relative aspect-[16/10] overflow-hidden" style={{ background: t.cover }}>
        {c.coverThumbnail ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={c.coverThumbnail}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            className="size-full object-cover opacity-95 transition duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="grid size-full place-items-center" style={{ color: t.text }}>
            <FolderHeart className="size-8 opacity-70" />
          </div>
        )}
        <span className="absolute bottom-2 left-2 rounded-full bg-ink/70 px-2 py-0.5 text-[11px] font-medium text-[#fbfaf5] backdrop-blur">
          {c.itemCount} {c.itemCount === 1 ? "save" : "saves"}
        </span>
        {stat ? (
          <span className="absolute right-2 top-2 rounded-full bg-surface/90 px-2 py-0.5 text-[11px] font-medium text-primary backdrop-blur">
            {stat}
          </span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3.5">
        <h3 className="line-clamp-1 text-[14.5px] font-semibold text-ink">{c.name}</h3>
        {c.description ? <p className="line-clamp-2 text-[12.5px] leading-relaxed text-muted">{c.description}</p> : null}
        {showOwner ? (
          <div className="mt-auto flex items-center gap-2 pt-2 text-[12px] text-muted">
            <Avatar src={c.owner.avatarUrl} name={c.owner.displayName} size={20} />
            <span className="truncate">@{c.owner.username}</span>
          </div>
        ) : null}
      </div>
    </Link>
  );
}
