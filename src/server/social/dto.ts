import "server-only";
import type { FeedCategoryKey } from "@/lib/feed-categories";
import type { ReelDTO } from "@/lib/social-types";
import type { schema } from "../db";

type Bookmark = typeof schema.reelBookmarks.$inferSelect;
type Reel = typeof schema.reels.$inferSelect;

/** Serialize a bookmark + its reel. Callers must already have passed the privacy gate. */
export function toReelDTO(b: Bookmark, r: Reel): ReelDTO {
  return {
    bookmarkId: b.id,
    reelId: r.id,
    url: r.normalizedUrl,
    platform: r.platform as ReelDTO["platform"],
    kind: r.kind as ReelDTO["kind"],
    title: b.customTitle || r.title || null,
    creatorName: r.creatorName,
    thumbnailUrl: r.thumbnailUrl,
    category: (b.category as FeedCategoryKey | null) ?? null,
    tags: b.tags,
    note: b.note,
    savedAt: b.savedAt.toISOString(),
  };
}
