/**
 * Owner-side wire types for My Feed & Collections (type-only; safe to import
 * from both server and client code).
 */
import type { FeedCategoryKey } from "@/lib/feed-categories";
import type { CollectionVisibility, ReelDTO } from "@/lib/social-types";

export type OwnerBookmarkDTO = ReelDTO & {
  /** User's own title override (null = using the source title). */
  customTitle: string | null;
  /** Title reported by the platform's oEmbed, if any. */
  sourceTitle: string | null;
  /** False when the platform shared no metadata (e.g. Instagram without oEmbed access). */
  metadataAvailable: boolean;
  hidden: boolean;
  collectionIds: string[];
};

export type ReelPreviewDTO = {
  reelId: string;
  url: string;
  platform: "youtube" | "instagram";
  kind: ReelDTO["kind"];
  title: string | null;
  creatorName: string | null;
  thumbnailUrl: string | null;
  metadataAvailable: boolean;
  /** Set when the user already saved this reel. */
  existingBookmarkId: string | null;
};

export type CoverStyle = "forest" | "cream" | "sage" | "ink";

export type CollectionDTO = {
  id: string;
  name: string;
  slug: string;
  description: string;
  visibility: CollectionVisibility;
  shareToken: string;
  coverStyle: CoverStyle;
  coverBookmarkId: string | null;
  coverUrl: string | null;
  defaultCategory: FeedCategoryKey | null;
  itemCount: number;
  /** Items hidden from public view inside this collection. */
  hiddenCount: number;
  createdAt: string;
  updatedAt: string;
};

export type FeedLogDTO = {
  id: string;
  localDate: string;
  loggedAt: string;
  reaction: string;
  reel: OwnerBookmarkDTO;
};

export type FeedStatsDTO = {
  today: string;
  totalSaves: number;
  totalLogs: number;
  /** Bookmarks saved in the last 7 days (rolling). */
  savesLast7Days: number;
  logsToday: number;
  /** Logs in the Monday-based week containing `today`. */
  logsThisWeek: number;
  currentStreak: number;
  longestStreak: number;
  collectionCount: number;
  /** Log counts per local day for the last ~53 weeks (only days with logs). */
  days: { date: string; count: number }[];
  /** Real counts of the user's saves by category (uncategorized excluded). */
  topCategories: { key: FeedCategoryKey; count: number; share: number }[];
  uncategorized: number;
};
