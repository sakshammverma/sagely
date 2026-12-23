/**
 * Server database schema (PostgreSQL via Drizzle).
 *
 * Conventions
 * - TS property names are camelCase; SQL columns are snake_case.
 * - Every user-owned row references `user.id` and cascades on account deletion.
 * - Public visibility is decided ONLY in src/server/social/visibility.ts —
 *   never query these tables for public pages without going through it.
 */
import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  customType,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
} from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => "bytea",
});

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

/* ════════════════════════ Auth (Better Auth) ════════════════════════ */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("account_user_idx").on(t.userId)],
);

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const rateLimit = pgTable("rate_limit", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  /** epoch milliseconds — needs bigint */
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

/* ════════════════════════ Profiles & privacy ════════════════════════ */

export const media = pgTable(
  "media",
  {
    id: id(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** avatar | cover | room_photo — governs who may fetch it */
    kind: text("kind").notNull(),
    mime: text("mime").notNull(),
    bytes: bytea("bytes").notNull(),
    width: integer("width"),
    height: integer("height"),
    createdAt: createdAt(),
  },
  (t) => [index("media_owner_idx").on(t.ownerId)],
);

export const userProfiles = pgTable(
  "user_profiles",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),
    /** lowercase, 3–24 chars, [a-z0-9_] */
    username: text("username").notNull(),
    displayName: text("display_name").notNull(),
    bio: text("bio").notNull().default(""),
    avatarMediaId: text("avatar_media_id").references(() => media.id, { onDelete: "set null" }),
    coverMediaId: text("cover_media_id").references(() => media.id, { onDelete: "set null" }),
    /** feed category keys the user highlights on their profile */
    interests: text("interests").array().notNull().default(sql`'{}'::text[]`),
    /** forest | cream | sage | ink */
    theme: text("theme").notNull().default("forest"),
    featuredCollectionId: text("featured_collection_id"),
    featuredBookmarkIds: text("featured_bookmark_ids").array().notNull().default(sql`'{}'::text[]`),
    /** Set by moderation; suspended users disappear from every public surface. */
    suspendedAt: timestamp("suspended_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("user_profiles_username_idx").on(t.username)],
);

export const userPrivacySettings = pgTable("user_privacy_settings", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  /** Private profile: nothing about the user is shown publicly (except to themselves). */
  profilePrivate: boolean("profile_private").notNull().default(false),
  /** Appear in Explore, search and "People to discover". */
  discoverable: boolean("discoverable").notNull().default(true),
  /** Allow weekly recaps to be published publicly. */
  recapsPublic: boolean("recaps_public").notNull().default(true),
  updatedAt: updatedAt(),
});

export const discoveryPreferences = pgTable("discovery_preferences", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  /** Category keys the user wants more of in Explore. */
  preferredCategories: text("preferred_categories").array().notNull().default(sql`'{}'::text[]`),
  updatedAt: updatedAt(),
});

/* ════════════════════════ Reels, collections, feed ════════════════════════ */

/** Canonical source content, de-duplicated platform-wide by normalized URL. Metadata only — never media. */
export const reels = pgTable(
  "reels",
  {
    id: id(),
    platform: text("platform").notNull(), // youtube | instagram
    kind: text("kind").notNull(), // video | short | reel | post
    platformId: text("platform_id").notNull(),
    normalizedUrl: text("normalized_url").notNull(),
    title: text("title"),
    creatorName: text("creator_name"),
    thumbnailUrl: text("thumbnail_url"),
    metadataProvider: text("metadata_provider").notNull().default("none"),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("reels_url_idx").on(t.normalizedUrl)],
);

export const feedCategories = pgTable("feed_categories", {
  key: text("key").primaryKey(),
  label: text("label").notNull(),
  position: integer("position").notNull().default(0),
});

/** A user's save of a reel (one per user per reel). */
export const reelBookmarks = pgTable(
  "reel_bookmarks",
  {
    id: id(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    reelId: text("reel_id")
      .notNull()
      .references(() => reels.id, { onDelete: "cascade" }),
    /** Shown instead of the source title (e.g. when Instagram metadata is unavailable). */
    customTitle: text("custom_title"),
    note: text("note").notNull().default(""),
    category: text("category").references(() => feedCategories.key, { onDelete: "set null" }),
    tags: text("tags").array().notNull().default(sql`'{}'::text[]`),
    /** Hidden items never appear publicly, even inside public collections. */
    hidden: boolean("hidden").notNull().default(false),
    savedAt: timestamp("saved_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("bookmarks_owner_reel_idx").on(t.ownerId, t.reelId),
    index("bookmarks_owner_saved_idx").on(t.ownerId, t.savedAt),
    index("bookmarks_reel_idx").on(t.reelId),
  ],
);

export const collections = pgTable(
  "collections",
  {
    id: id(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    description: text("description").notNull().default(""),
    /** Cover: a bookmark's thumbnail, or a palette style when null. */
    coverBookmarkId: text("cover_bookmark_id"),
    coverStyle: text("cover_style").notNull().default("forest"),
    /** public | private | unlisted */
    visibility: text("visibility").notNull().default("private"),
    /** Secret token for unlisted sharing (rotatable). */
    shareToken: text("share_token")
      .notNull()
      .$defaultFn(() => crypto.randomUUID().replace(/-/g, "").slice(0, 16)),
    defaultCategory: text("default_category").references(() => feedCategories.key, { onDelete: "set null" }),
    position: integer("position").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("collections_owner_slug_idx").on(t.ownerId, t.slug),
    index("collections_visibility_idx").on(t.visibility, t.updatedAt),
  ],
);

export const collectionItems = pgTable(
  "collection_items",
  {
    collectionId: text("collection_id")
      .notNull()
      .references(() => collections.id, { onDelete: "cascade" }),
    bookmarkId: text("bookmark_id")
      .notNull()
      .references(() => reelBookmarks.id, { onDelete: "cascade" }),
    addedAt: timestamp("added_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.collectionId, t.bookmarkId] }), index("collection_items_bookmark_idx").on(t.bookmarkId)],
);

/** Daily Feed Log: each time a user logs something that caught their attention. */
export const dailyFeedLogs = pgTable(
  "daily_feed_logs",
  {
    id: id(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    bookmarkId: text("bookmark_id")
      .notNull()
      .references(() => reelBookmarks.id, { onDelete: "cascade" }),
    /** Short thought or reaction at the moment of logging. */
    reaction: text("reaction").notNull().default(""),
    loggedAt: timestamp("logged_at", { withTimezone: true }).notNull().defaultNow(),
    /** The user's local calendar day (YYYY-MM-DD) — supplied by the client so days match their timezone. */
    localDate: date("local_date", { mode: "string" }).notNull(),
  },
  (t) => [index("feed_logs_owner_date_idx").on(t.ownerId, t.localDate)],
);

/* ════════════════════════ Weekly recaps ════════════════════════ */

export const weeklyFeedRecaps = pgTable(
  "weekly_feed_recaps",
  {
    id: id(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Monday of the recap week (YYYY-MM-DD, user's local calendar). */
    weekStart: date("week_start", { mode: "string" }).notNull(),
    /** Computed snapshot (see src/server/social/recap.ts → RecapData). */
    data: jsonb("data").notNull(),
    /** AI personality-style summary; null until generated. */
    summary: text("summary"),
    theme: text("theme").notNull().default("forest"),
    /** private | public */
    visibility: text("visibility").notNull().default("private"),
    showIdentity: boolean("show_identity").notNull().default(true),
    hiddenBookmarkIds: text("hidden_bookmark_ids").array().notNull().default(sql`'{}'::text[]`),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("recaps_owner_week_idx").on(t.ownerId, t.weekStart)],
);

/** Export/share log for recap cards (format + card), used for analytics and cache-busting. */
export const recapAssets = pgTable(
  "recap_assets",
  {
    id: id(),
    recapId: text("recap_id")
      .notNull()
      .references(() => weeklyFeedRecaps.id, { onDelete: "cascade" }),
    card: text("card").notNull(),
    format: text("format").notNull(), // story (9:16) | feed (4:5)
    action: text("action").notNull(), // download | share | copy_link
    createdAt: createdAt(),
  },
  (t) => [index("recap_assets_recap_idx").on(t.recapId)],
);

/* ════════════════════════ Social graph & interactions ════════════════════════ */

export const profileFollowers = pgTable(
  "profile_followers",
  {
    followerId: text("follower_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    followingId: text("following_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.followerId, t.followingId] }), index("followers_following_idx").on(t.followingId)],
);

/**
 * Lightweight, de-duplicated activity used for "trending" — real platform
 * activity only. viewerKey is a salted daily hash for anonymous visitors.
 */
export const profileInteractions = pgTable(
  "profile_interactions",
  {
    id: id(),
    kind: text("kind").notNull(), // profile_view | collection_view | recap_view | save_from_profile | link_copy
    targetUserId: text("target_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    collectionId: text("collection_id").references(() => collections.id, { onDelete: "cascade" }),
    recapId: text("recap_id").references(() => weeklyFeedRecaps.id, { onDelete: "cascade" }),
    viewerKey: text("viewer_key").notNull(),
    day: date("day", { mode: "string" }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    // NULLS NOT DISTINCT so profile views (no collection/recap) still de-duplicate per viewer per day.
    unique("interactions_dedupe_key")
      .on(t.kind, t.targetUserId, t.collectionId, t.recapId, t.viewerKey, t.day)
      .nullsNotDistinct(),
    index("interactions_trending_idx").on(t.kind, t.createdAt),
  ],
);

export const notifications = pgTable(
  "notifications",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** follow | room_like | room_match | room_message | report_update */
    kind: text("kind").notNull(),
    actorId: text("actor_id").references(() => user.id, { onDelete: "cascade" }),
    entityId: text("entity_id"),
    data: jsonb("data").notNull().default(sql`'{}'::jsonb`),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("notifications_user_idx").on(t.userId, t.createdAt)],
);

/* ════════════════════════ The Room (opt-in, 18+) ════════════════════════ */

export const roomProfiles = pgTable(
  "room_profiles",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),
    displayName: text("display_name").notNull(),
    photoMediaId: text("photo_media_id").references(() => media.id, { onDelete: "set null" }),
    birthDate: date("birth_date", { mode: "string" }).notNull(),
    /** none | pending | verified | failed */
    ageVerification: text("age_verification").notNull().default("none"),
    /** provider name, or "dev_attestation" (development only) */
    verificationMethod: text("verification_method"),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    intro: text("intro").notNull().default(""),
    interests: text("interests").array().notNull().default(sql`'{}'::text[]`),
    hobbies: text("hobbies").array().notNull().default(sql`'{}'::text[]`),
    /** friendship | dating | collaboration */
    connectionTypes: text("connection_types").array().notNull().default(sql`'{}'::text[]`),
    gender: text("gender"),
    /** Only used for dating matches, only if set. */
    interestedIn: text("interested_in").array().notNull().default(sql`'{}'::text[]`),
    /** City-level only. Never coordinates. */
    city: text("city"),
    /** Public bookmarks the user chose to show on their Room card. */
    favoriteBookmarkIds: text("favorite_bookmark_ids").array().notNull().default(sql`'{}'::text[]`),
    /** Paused profiles are hidden from discovery but keep matches. */
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("room_profiles_active_idx").on(t.active, t.ageVerification)],
);

export const roomLikes = pgTable(
  "room_likes",
  {
    fromUserId: text("from_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    toUserId: text("to_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** like | pass */
    kind: text("kind").notNull(),
    /** Optional note sent with a connection request. */
    note: text("note"),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.fromUserId, t.toUserId] }), index("room_likes_to_idx").on(t.toUserId, t.kind)],
);

export const roomMatches = pgTable(
  "room_matches",
  {
    id: id(),
    /** userA < userB lexicographically, so each pair has one row. */
    userA: text("user_a")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    userB: text("user_b")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    compatibility: integer("compatibility"),
    createdAt: createdAt(),
    unmatchedAt: timestamp("unmatched_at", { withTimezone: true }),
    unmatchedBy: text("unmatched_by"),
  },
  (t) => [uniqueIndex("room_matches_pair_idx").on(t.userA, t.userB)],
);

export const conversations = pgTable("conversations", {
  id: id(),
  matchId: text("match_id")
    .notNull()
    .unique()
    .references(() => roomMatches.id, { onDelete: "cascade" }),
  createdAt: createdAt(),
  lastMessageAt: timestamp("last_message_at", { withTimezone: true }),
});

export const conversationMessages = pgTable(
  "conversation_messages",
  {
    id: id(),
    conversationId: text("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    senderId: text("sender_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    body: text("body").notNull().default(""),
    /** { type: "collection" | "reel", id } — only public items may be attached */
    attachment: jsonb("attachment"),
    createdAt: createdAt(),
    readAt: timestamp("read_at", { withTimezone: true }),
  },
  (t) => [index("messages_conversation_idx").on(t.conversationId, t.createdAt)],
);

/* ════════════════════════ Safety ════════════════════════ */

export const userBlocks = pgTable(
  "user_blocks",
  {
    blockerId: text("blocker_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    blockedId: text("blocked_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Where the block was made: "profile" (public pages) or "room". Decides which identity the blocker sees in their list, so a Room identity is never linked to a public profile. */
    source: text("source").notNull().default("profile"),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.blockerId, t.blockedId] }), index("blocks_blocked_idx").on(t.blockedId)],
);

export const userReports = pgTable(
  "user_reports",
  {
    id: id(),
    /** Reports outlive account deletion (moderation evidence) — ids become null. */
    reporterId: text("reporter_id").references(() => user.id, { onDelete: "set null" }),
    targetUserId: text("target_user_id").references(() => user.id, { onDelete: "set null" }),
    /** profile | collection | bookmark | recap | room_profile | message */
    targetType: text("target_type").notNull(),
    targetId: text("target_id"),
    reason: text("reason").notNull(),
    details: text("details").notNull().default(""),
    /** open | dismissed | actioned */
    status: text("status").notNull().default("open"),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewedBy: text("reviewed_by"),
    createdAt: createdAt(),
  },
  (t) => [index("reports_status_idx").on(t.status, t.createdAt)],
);

/* ════════════════════════ Studio workspace ════════════════════════ */

/** Studio data (drafts, Brand DNA, tracked posts, calendar) synced from the browser. Private to its owner. */
export const workspaces = pgTable("workspaces", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  data: jsonb("data").notNull(),
  /** Optimistic concurrency: a save must name the revision it was based on. */
  revision: integer("revision").notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** Fixed-window counters for app-level rate limits (works across serverless instances). */
export const appRateLimits = pgTable("app_rate_limits", {
  key: text("key").primaryKey(),
  windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
  count: integer("count").notNull().default(0),
});
