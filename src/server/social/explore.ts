import "server-only";
import { sql } from "drizzle-orm";
import { CATEGORY_KEYS, type FeedCategoryKey } from "@/lib/feed-categories";
import type { PublicUserDTO, ReelDTO } from "@/lib/social-types";
import { getDb, rowsOf } from "../db";
import { mediaUrl } from "../media";
import { REEL_COLUMNS, iso, queryCollections, queryPublicReels, rowToReel, type CollectionSummary } from "./profiles";
import { bookmarkPublic, collectionPublic, ownerDiscoverable, ownerVisible } from "./visibility";

/*
 * Explore / search / trending. Discovery surfaces only include users who are
 * visible AND discoverable (rule 2). Trending counts come exclusively from
 * real rows (profile_interactions, reel_bookmarks, profile_followers) — when
 * there is too little activity we say so and show recent public content.
 * Aliases: see profiles.ts (outer: prof, bm, rl, col, itx).
 */

export type PersonDTO = PublicUserDTO & {
  bio: string;
  publicCollections: number;
  followers: number;
};

export type TrendingCollection = CollectionSummary & { views7d: number };
export type TrendingReel = ReelDTO & { savers7d: number };

const TREND_WINDOW = sql`now() - interval '7 days'`;
/** Minimum real activity before something is labelled "trending". */
export const TRENDING_MIN = 2;

function likePattern(q: string) {
  return `%${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
}

export function normalizeQuery(q: string | null | undefined) {
  return (q ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
}

export function normalizeCategory(c: string | null | undefined): FeedCategoryKey | null {
  return c && (CATEGORY_KEYS as string[]).includes(c) ? (c as FeedCategoryKey) : null;
}

/* ── People ──────────────────────────────────────────────── */

type PersonRow = {
  username: string;
  display_name: string;
  avatar_media_id: string | null;
  bio: string;
  public_collections: number;
  followers: number;
};

const PERSON_COLUMNS = sql`
  prof.username, prof.display_name, prof.avatar_media_id, prof.bio,
  (select count(*)::int from collections col where col.owner_id = prof.user_id and col.visibility = 'public') as public_collections,
  (select count(*)::int from profile_followers f where f.following_id = prof.user_id) as followers`;

function rowToPerson(r: PersonRow): PersonDTO {
  return {
    username: r.username,
    displayName: r.display_name,
    avatarUrl: mediaUrl(r.avatar_media_id),
    bio: r.bio,
    publicCollections: Number(r.public_collections),
    followers: Number(r.followers),
  };
}

export async function searchPeople(q: string, viewerId: string | null, limitN = 12): Promise<PersonDTO[]> {
  const db = await getDb();
  const pat = likePattern(q.toLowerCase());
  return rowsOf<PersonRow>(
    await db.execute(sql`
      select ${PERSON_COLUMNS}
      from user_profiles prof
      where ${ownerDiscoverable(sql`prof.user_id`, viewerId)}
        and (prof.username like ${pat} or lower(prof.display_name) like ${pat})
      order by (prof.username = ${q.toLowerCase()}) desc, prof.username asc
      limit ${limitN}`),
  ).map(rowToPerson);
}

/** People with public collections the viewer doesn't already follow. Ordered by real follower count, then recency. */
export async function peopleToDiscover(viewerId: string | null, limitN = 8): Promise<PersonDTO[]> {
  const db = await getDb();
  const notMe = viewerId
    ? sql`and prof.user_id <> ${viewerId}
          and not exists (select 1 from profile_followers f where f.follower_id = ${viewerId} and f.following_id = prof.user_id)`
    : sql``;
  return rowsOf<PersonRow>(
    await db.execute(sql`
      select * from (
        select ${PERSON_COLUMNS}, prof.updated_at
        from user_profiles prof
        where ${ownerDiscoverable(sql`prof.user_id`, viewerId)} ${notMe}
      ) people
      where people.public_collections > 0
      order by people.followers desc, people.updated_at desc
      limit ${limitN}`),
  ).map(rowToPerson);
}

/* ── Collections ─────────────────────────────────────────── */

const discoverableCollection = (viewerId: string | null) =>
  sql`${collectionPublic(sql`col.visibility`)} and ${ownerDiscoverable(sql`col.owner_id`, viewerId)}`;

export function searchCollections(q: string, viewerId: string | null, limitN = 12) {
  const pat = likePattern(q.toLowerCase());
  return queryCollections(
    sql`${discoverableCollection(viewerId)} and (lower(col.name) like ${pat} or lower(col.description) like ${pat})`,
    sql`col.updated_at desc`,
    limitN,
  );
}

export function recentPublicCollections(viewerId: string | null, limitN = 8) {
  return queryCollections(
    sql`${discoverableCollection(viewerId)}
        and exists (select 1 from collection_items ci3 join reel_bookmarks bm3 on bm3.id = ci3.bookmark_id
                    where ci3.collection_id = col.id and bm3.hidden = false)`,
    sql`col.updated_at desc`,
    limitN,
  );
}

/** Collections ranked by distinct viewers in the last 7 days (real profile_interactions rows). */
export async function trendingCollections(viewerId: string | null, limitN = 8): Promise<TrendingCollection[]> {
  const db = await getDb();
  const counts = rowsOf<{ collection_id: string; views: number }>(
    await db.execute(sql`
      select itx.collection_id, count(distinct itx.viewer_key)::int as views
      from profile_interactions itx
      join collections col on col.id = itx.collection_id
      where itx.kind = 'collection_view' and itx.created_at > ${TREND_WINDOW}
        and ${discoverableCollection(viewerId)}
      group by itx.collection_id
      having count(distinct itx.viewer_key) >= ${TRENDING_MIN}
      order by views desc
      limit ${limitN}`),
  );
  if (!counts.length) return [];
  const ids = counts.map((c) => c.collection_id);
  const cols = await queryCollections(
    sql`col.id in (${sql.join(
      ids.map((id) => sql`${id}`),
      sql`, `,
    )}) and ${discoverableCollection(viewerId)}`,
    sql`col.updated_at desc`,
    limitN,
  );
  return counts
    .map((c) => {
      const col = cols.find((x) => x.id === c.collection_id);
      return col ? { ...col, views7d: Number(c.views) } : null;
    })
    .filter((x): x is TrendingCollection => Boolean(x));
}

/* ── Reels ───────────────────────────────────────────────── */

export async function searchReels(q: string, viewerId: string | null, limitN = 12) {
  const pat = likePattern(q.toLowerCase());
  return withSavers(await dedupeByReel(
    queryPublicReels(
      sql`${ownerDiscoverable(sql`bm.owner_id`, viewerId)}
          and (lower(coalesce(bm.custom_title, '')) like ${pat} or lower(coalesce(rl.title, '')) like ${pat}
               or lower(coalesce(rl.creator_name, '')) like ${pat})`,
      sql`bm.saved_at desc`,
      limitN * 3,
    ),
    limitN,
  ));
}

export async function recentPublicReels(viewerId: string | null, category: FeedCategoryKey | null, limitN = 12) {
  const cat = category ? sql`and bm.category = ${category}` : sql``;
  return withSavers(
    await dedupeByReel(
      queryPublicReels(sql`${ownerDiscoverable(sql`bm.owner_id`, viewerId)} ${cat}`, sql`bm.saved_at desc`, limitN * 3),
      limitN,
    ),
  );
}

/**
 * Reels saved publicly by the most distinct people in the last 7 days. The
 * card shows the reel (not any one person's note) plus the real saver count.
 */
export async function trendingReels(viewerId: string | null, limitN = 8): Promise<TrendingReel[]> {
  const db = await getDb();
  const rows = rowsOf<Parameters<typeof rowToReel>[0] & { savers: number; source_title: string | null }>(
    await db.execute(sql`
      with counted as (
        select bm.reel_id, count(distinct bm.owner_id)::int as savers, max(bm.saved_at) as latest
        from reel_bookmarks bm
        where bm.saved_at > ${TREND_WINDOW}
          and ${bookmarkPublic(sql`bm.id`, sql`bm.hidden`)}
          and ${ownerDiscoverable(sql`bm.owner_id`, viewerId)}
        group by bm.reel_id
        having count(distinct bm.owner_id) >= ${TRENDING_MIN}
      ),
      representative as (
        select distinct on (bm.reel_id) ${REEL_COLUMNS}, rl.title as source_title, counted.savers, counted.latest
        from counted
        join reel_bookmarks bm on bm.reel_id = counted.reel_id
        join reels rl on rl.id = bm.reel_id
        where ${bookmarkPublic(sql`bm.id`, sql`bm.hidden`)} and ${ownerDiscoverable(sql`bm.owner_id`, viewerId)}
        order by bm.reel_id, bm.saved_at desc
      )
      select * from representative order by savers desc, latest desc limit ${limitN}`),
  );
  // Aggregate card: source title only — never one saver's custom title, note or tags.
  return rows.map((r) => ({
    ...rowToReel(r, { withNote: false }),
    title: r.source_title,
    tags: [],
    savers7d: Number(r.savers),
  }));
}

/** Real counts of public saves per category (discoverable owners only). */
export async function categoryCounts(viewerId: string | null): Promise<Partial<Record<FeedCategoryKey, number>>> {
  const db = await getDb();
  const rows = rowsOf<{ category: string; n: number }>(
    await db.execute(sql`
      select bm.category, count(distinct bm.reel_id)::int as n
      from reel_bookmarks bm
      where bm.category is not null
        and ${bookmarkPublic(sql`bm.id`, sql`bm.hidden`)}
        and ${ownerDiscoverable(sql`bm.owner_id`, viewerId)}
      group by bm.category`),
  );
  return Object.fromEntries(rows.map((r) => [r.category, Number(r.n)]));
}

/** Recent public saves from people the viewer follows (visible, not necessarily discoverable). */
export async function followingReels(viewerId: string, limitN = 12) {
  return withSavers(
    await queryPublicReels(
      sql`bm.owner_id in (select f.following_id from profile_followers f where f.follower_id = ${viewerId})
          and ${ownerVisible(sql`bm.owner_id`, viewerId)}`,
      sql`bm.saved_at desc`,
      limitN,
    ),
  );
}

export type AttributedReel = ReelDTO & { savedBy: { username: string; displayName: string } | null };

/** Attach the public identity of whoever saved each (already gated) bookmark, so notes are always attributed. */
export async function withSavers(reels: ReelDTO[]): Promise<AttributedReel[]> {
  if (!reels.length) return [];
  const db = await getDb();
  const owners = rowsOf<{ bookmark_id: string; username: string; display_name: string }>(
    await db.execute(sql`
      select bm.id as bookmark_id, prof.username, prof.display_name
      from reel_bookmarks bm join user_profiles prof on prof.user_id = bm.owner_id
      where bm.id in (${sql.join(
        reels.map((r) => sql`${r.bookmarkId}`),
        sql`, `,
      )})`),
  );
  return reels.map((r) => {
    const o = owners.find((x) => x.bookmark_id === r.bookmarkId);
    return { ...r, savedBy: o ? { username: o.username, displayName: o.display_name } : null };
  });
}

/* ── Composite ───────────────────────────────────────────── */

export async function searchAll(q: string, viewerId: string | null) {
  const [people, collections, reels] = await Promise.all([
    searchPeople(q, viewerId),
    searchCollections(q, viewerId),
    searchReels(q, viewerId),
  ]);
  return { people, collections, reels };
}

async function dedupeByReel(p: Promise<ReelDTO[]>, limitN: number) {
  const seen = new Set<string>();
  const out: ReelDTO[] = [];
  for (const r of await p) {
    if (seen.has(r.reelId)) continue;
    seen.add(r.reelId);
    out.push(r);
    if (out.length >= limitN) break;
  }
  return out;
}

export { iso };
