import Link from "next/link";
import { BookmarkPlus } from "lucide-react";

/** Save someone else's (public) reel into your own collections — handled by My Feed. */
export function SaveToMine({ url }: { url: string }) {
  return (
    <Link
      href={`/app/feed?save=${encodeURIComponent(url)}`}
      className="-my-1.5 inline-flex items-center gap-1.5 py-1.5 text-[12.5px] font-medium text-primary hover:underline"
    >
      <BookmarkPlus className="size-3.5" />
      Save to my collections
    </Link>
  );
}
