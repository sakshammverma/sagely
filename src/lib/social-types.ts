/**
 * Wire types for the social layer (API responses). Framework-free.
 * Reels are metadata only: we link to the original and always credit the creator.
 */
import type { FeedCategoryKey } from "./feed-categories";

export type ReelDTO = {
  bookmarkId: string;
  reelId: string;
  /** Canonical link to the original post — the only way the video is played. */
  url: string;
  platform: "youtube" | "instagram";
  kind: "video" | "short" | "reel" | "post";
  /** customTitle ?? source title ?? null */
  title: string | null;
  creatorName: string | null;
  thumbnailUrl: string | null;
  category: FeedCategoryKey | null;
  tags: string[];
  /** Owner's note. Only included for the owner or when the bookmark is public. */
  note: string;
  savedAt: string;
};

export type PublicUserDTO = {
  username: string;
  displayName: string;
  avatarUrl: string | null;
};

export type CollectionVisibility = "public" | "private" | "unlisted";
