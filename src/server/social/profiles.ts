import "server-only";
import { sql, type SQL } from "drizzle-orm";
import type { FeedCategoryKey } from "@/lib/feed-categories";
import type { ReelDTO } from "@/lib/social-types";
import { getDb, rowsOf } from "../db";
import { mediaUrl } from "../media";
import { bookmarkPublic, collectionPublic, ownerVisible, recapPublic } from "./visibility";

/*
 * Public read layer for profiles and collections.
 *
 * Every function here composes the privacy gate (visibility.ts) in SQL.
 * ALIAS RULE: the gate's subqueries use the aliases p, s, b, s2, s3, c, ci —
 * outer queries here use prof, priv, bm, rl, col, rc, fol so the gate's
 * column references can never be captured by an inner alias.
 */

export type ProfileTheme = "forest" | "cream" | "sage" | "ink";

export type PublicProfile = {
  userId: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  coverUrl: string | null;
  interests: FeedCategoryKey[];
  theme: ProfileTheme;
  featuredCollectionId: string | null;
  featuredBookmarkIds: string[];
  followers: number;
  following: number;
  /** Viewer-relative */
  isOwner: boolean;
  viewerFollows: boolean;
  /** Only meaningful to the owner (others never see private profiles). */
  isPrivate: boolean;
};

export type CollectionSummary = {
  id: string;
  name: string;
  slug: string;
  description: string;
  coverStyle: string;
  coverThumbnail: string | null;
  itemCount: number;
  updatedAt: string;
  owner: { username: string; displayName: string; avatarUrl: string | null };
};

export type RecapSummary = { id: string; weekStart: string; publishedAt: string | null };

export function iso(v: unknown): string {
  if (v instanceof Date) return v.toISOString();
  if (typeof v === "string") return new Date(v).toISOString();
  return new Date(0).toISOString();
}

/** Standard reel projection (outer aliases bm + rl). */
export const REEL_COLUMNS = sql`
  bm.id as bookmark_id, rl.id as reel_id, rl.normalized_url as url, rl.platform, rl.kind,
  coalesce(nullif(bm.custom_title, ''), rl.title) as title, rl.creator_name, rl.thumbnail_url,
  bm.category, bm.tags, bm.note, bm.saved_at`;

type ReelRow = {
  bookmark_id: string;
  reel_id: string;
  url: string;
  platform: string;
  kind: string;
  title: string | null;
  creator_name: string | null;
  thumbnail_url: string | null;
  category: string | null;
  tags: string[] | null;
  note: string | null;
  saved_at: unknown;
};

export function rowToReel(r: ReelRow, opts: { withNote?: boolean } = {}): ReelDTO {
  return {
    bookmarkId: r.bookmark_id,
    reelId: r.reel_id,
    url: r.url,
    platform: r.platform as ReelDTO["platform"],
    kind: r.kind as ReelDTO["kind"],
    title: r.title,
    creatorName: r.creator_name,
    thumbnailUrl: r.thumbnail_url,
    category: (r.category as FeedCategoryKey | null) ?? null,
    tags: r.tags ?? [],
    note: opts.withNote === false ? "" : (r.note ?? ""),
    savedAt: iso(r.saved_at),
  };
}

export function inList(ids: string[]): SQL {
  return sql.join(
    ids.map((id) => sql`${id}`),
    sql`, `,
  );
}

/* ── Profile ─────────────────────────────────────────────── */

export async function getPublicProfile(username: string, viewerId: string | null): Promise<PublicProfile | null> {
  const uname = username.toLowerCase();
  if (!/^[a-z0-9_]{1,32}$/.test(uname)) return null;
  const db = await getDb();
  const viewerFollows = viewerId
    ? sql`exists (select 1 from profile_followers f where f.follower_id = ${viewerId} and f.following_id = prof.user_id)`
    : sql`false`;
  const [row] = rowsOf<{
    user_id: string;
    username: string;
    display_name: string;
    bio: string;
    avatar_media_id: string | null;
    cover_media_id: string | null;
    interests: string[] | null;
    theme: string;
    featured_collection_id: string | null;
    featured_bookmark_ids: string[] | null;
    profile_private: boolean;
    followers: number;
    following: number;
    viewer_follows: boolean;
  }>(
    await db.execute(sql`
      select prof.user_id, prof.username, prof.display_name, prof.bio, prof.avatar_media_id, prof.cover_media_id,
        prof.interests, prof.theme, prof.featured_collection_id, prof.featured_bookmark_ids, priv.profile_private,
        (select count(*)::int from profile_followers f where f.following_id = prof.user_id) as followers,
        (select count(*)::int from profile_followers f where f.follower_id = prof.user_id) as following,
        ${viewerFollows} as viewer_follows
      from user_profiles prof
      join user_privacy_settings priv on priv.user_id = prof.user_id
      where prof.username = ${uname}
        and ${ownerVisible(sql`prof.user_id`, viewerId)}
      limit 1`),
  );
  if (!row) return null;
  return {
    userId: row.user_id,
    username: row.username,
    displayName: row.display_name,
    bio: row.bio,
    avatarUrl: mediaUrl(row.avatar_media_id),
    coverUrl: mediaUrl(row.cover_media_id),
    interests: (row.interests ?? []) as FeedCategoryKey[],
    theme: (["forest", "cream", "sage", "ink"].includes(row.theme) ? row.theme : "forest") as ProfileTheme,
    featuredCollectionId: row.featured_collection_id,
    featuredBookmarkIds: row.featured_bookmark_ids ?? [],
    followers: Number(row.followers),
    following: Number(row.following),
    isOwner: viewerId === row.user_id,
    viewerFollows: Boolean(row.viewer_follows),
    isPrivate: Boolean(row.profile_private),
  };
}

/* ── Collections ─────────────────────────────────────────── */

/** Collections query fragment (outer alias col + prof). Item counts/covers only consider non-hidden items. */
function collectionSelect(where: SQL, order: SQL, limitN: number) {
  return sql`
    select col.id, col.name, col.slug, col.description, col.cover_style, col.updated_at,
      prof.username, prof.display_name, prof.avatar_media_id,
      (select count(*)::int from collection_items ci2 join reel_bookmarks bm2 on bm2.id = ci2.bookmark_id
        where ci2.collection_id = col.id and bm2.hidden = false) as item_count,
      coalesce(
        (select rl2.thumbnail_url from reel_bookmarks bm2 join reels rl2 on rl2.id = bm2.reel_id
          join collection_items ci2 on ci2.bookmark_id = bm2.id and ci2.collection_id = col.id
          where bm2.id = col.cover_bookmark_id and bm2.hidden = false),
        (select rl2.thumbnail_url from collection_items ci2 join reel_bookmarks bm2 on bm2.id = ci2.bookmark_id
          join reels rl2 on rl2.id = bm2.reel_id
          where ci2.collection_id = col.id and bm2.hidden = false and rl2.thumbnail_url is not null
          order by ci2.added_at desc limit 1)
      ) as cover_thumbnail
    from collections col
    join user_profiles prof on prof.user_id = col.owner_id
    where ${where}
    order by ${order}
    limit ${limitN}`;
}

type CollectionRow = {
  id: string;
  name: string;
  slug: string;
  description: string;
  cover_style: string;
  updated_at: unknown;
  username: string;
  display_name: string;
  avatar_media_id: string | null;
  item_count: number;
  cover_thumbnail: string | null;
};

export function rowToCollection(r: CollectionRow): CollectionSummary {
  return {
    id: r.id,
    name: r.name,
    slug: r.slug,
    description: r.description,
    coverStyle: r.cover_style,
    coverThumbnail: r.cover_thumbnail,
    itemCount: Number(r.item_count),
    updatedAt: iso(r.updated_at),
    owner: { username: r.username, displayName: r.display_name, avatarUrl: mediaUrl(r.avatar_media_id) },
  };
}

export async function queryCollections(where: SQL, order: SQL = sql`col.updated_at desc`, limitN = 24) {
  const db = await getDb();
  return rowsOf<CollectionRow>(await db.execute(collectionSelect(where, order, limitN))).map(rowToCollection);
}

/** A visible owner's public collections. */
export function getProfileCollections(ownerId: string, viewerId: string | null) {
  return queryCollections(
    sql`col.owner_id = ${ownerId} and ${collectionPublic(sql`col.visibility`)} and ${ownerVisible(sql`col.owner_id`, viewerId)}`,
    sql`col.position asc, col.updated_at desc`,
    60,
  );
}

/* ── Bookmarks ───────────────────────────────────────────── */

export async function queryPublicReels(where: SQL, order: SQL = sql`bm.saved_at desc`, limitN = 24) {
  const db = await getDb();
  return rowsOf<ReelRow>(
    await db.execute(sql`
      select ${REEL_COLUMNS}
      from reel_bookmarks bm join reels rl on rl.id = bm.reel_id
      where ${bookmarkPublic(sql`bm.id`, sql`bm.hidden`)} and ${where}
      order by ${order}
      limit ${limitN}`),
  ).map((r) => rowToReel(r));
}

export function getRecentPublicReels(ownerId: string, viewerId: string | null, limitN = 12) {
  return queryPublicReels(sql`bm.owner_id = ${ownerId} and ${ownerVisible(sql`bm.owner_id`, viewerId)}`, sql`bm.saved_at desc`, limitN);
}

/** Featured saves, in the owner's chosen order, filtered to those still public. */
export async function getFeaturedReels(ownerId: string, ids: string[], viewerId: string | null) {
  const clean = ids.filter((id) => typeof id === "string").slice(0, 6);
  if (!clean.length) return [];
  const rows = await queryPublicReels(
    sql`bm.owner_id = ${ownerId} and bm.id in (${inList(clean)}) and ${ownerVisible(sql`bm.owner_id`, viewerId)}`,
    sql`bm.saved_at desc`,
    6,
  );
  return clean.map((id) => rows.find((r) => r.bookmarkId === id)).filter((r): r is ReelDTO => Boolean(r));
}

/* ── Recaps ──────────────────────────────────────────────── */

export async function getPublicRecaps(ownerId: string, viewerId: string | null, limitN = 8): Promise<RecapSummary[]> {
  const db = await getDb();
  return rowsOf<{ id: string; week_start: string; published_at: unknown }>(
    await db.execute(sql`
      select rc.id, rc.week_start::text as week_start, rc.published_at
      from weekly_feed_recaps rc
      where rc.owner_id = ${ownerId}
        and ${recapPublic(sql`rc.visibility`, sql`rc.owner_id`)}
        and ${ownerVisible(sql`rc.owner_id`, viewerId)}
      order by rc.week_start desc
      limit ${limitN}`),
  ).map((r) => ({ id: r.id, weekStart: r.week_start, publishedAt: r.published_at ? iso(r.published_at) : null }));
}

/* ── Single collection pages ─────────────────────────────── */

export type CollectionPage = {
  collection: CollectionSummary & { visibility: "public" | "unlisted" | "private"; ownerId: string };
  items: ReelDTO[];
  isOwner: boolean;
};

async function loadItems(collectionId: string, mode: "public" | "unlisted") {
  const db = await getDb();
  // Public pages: rule 4 (not hidden + in a public collection). Unlisted pages: non-hidden items of THIS collection only.
  const gate = mode === "public" ? bookmarkPublic(sql`bm.id`, sql`bm.hidden`) : sql`bm.hidden = false`;
  return rowsOf<ReelRow>(
    await db.execute(sql`
      select ${REEL_COLUMNS}
      from collection_items itm
      join reel_bookmarks bm on bm.id = itm.bookmark_id
      join reels rl on rl.id = bm.reel_id
      where itm.collection_id = ${collectionId} and ${gate}
      order by itm.added_at desc
      limit 300`),
  ).map((r) => rowToReel(r));
}

async function collectionMeta(where: SQL) {
  const db = await getDb();
  const [row] = rowsOf<CollectionRow & { visibility: string; owner_id: string }>(
    await db.execute(sql`
      select sub.*, col2.visibility, col2.owner_id from (${collectionSelect(where, sql`col.updated_at desc`, 1)}) sub
      join collections col2 on col2.id = sub.id`),
  );
  return row ?? null;
}

/** /u/[username]/[slug] — public collections only, owner visible to viewer. */
export async function getPublicCollection(username: string, slug: string, viewerId: string | null): Promise<CollectionPage | null> {
  const uname = username.toLowerCase();
  const row = await collectionMeta(
    sql`prof.username = ${uname} and col.slug = ${slug} and ${collectionPublic(sql`col.visibility`)} and ${ownerVisible(sql`col.owner_id`, viewerId)}`,
  );
  if (!row) return null;
  return {
    collection: { ...rowToCollection(row), visibility: "public", ownerId: row.owner_id },
    items: await loadItems(row.id, "public"),
    isOwner: viewerId === row.owner_id,
  };
}

/**
 * /c/[token] — unlisted share links. Works for unlisted (and public) collections.
 * Policy: the owner must still be visible to the viewer (rule 1) — a private or
 * suspended profile, or a block either way, makes the link 404. Privacy settings
 * always win over a previously shared link.
 */
export async function getSharedCollection(token: string, viewerId: string | null): Promise<CollectionPage | null> {
  if (!/^[a-zA-Z0-9]{8,64}$/.test(token)) return null;
  const row = await collectionMeta(
    sql`col.share_token = ${token} and col.visibility in ('unlisted', 'public') and ${ownerVisible(sql`col.owner_id`, viewerId)}`,
  );
  if (!row) return null;
  const visibility = row.visibility === "public" ? "public" : "unlisted";
  return {
    collection: { ...rowToCollection(row), visibility, ownerId: row.owner_id },
    items: await loadItems(row.id, "unlisted"),
    isOwner: viewerId === row.owner_id,
  };
}
