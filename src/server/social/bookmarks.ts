import "server-only";
import { and, asc, desc, eq, inArray, sql, type SQL } from "drizzle-orm";
import { z } from "zod/v4";
import type { OwnerBookmarkDTO, ReelPreviewDTO } from "@/components/feed/types";
import { CATEGORY_KEYS, type FeedCategoryKey } from "@/lib/feed-categories";
import { getDb, schema } from "../db";
import { ApiError } from "../http";
import { toReelDTO } from "./dto";
import { resolveReel } from "./reels";

type Bookmark = typeof schema.reelBookmarks.$inferSelect;
type Reel = typeof schema.reels.$inferSelect;

/* ── Validation ────────────────────────────────────────────── */

export const CategorySchema = z.enum(CATEGORY_KEYS as [FeedCategoryKey, ...FeedCategoryKey[]]);

/** lowercase, no '#', words joined by '-', [a-z0-9_-], ≤ 24 chars, unique, max 10. */
export function normalizeTags(tags: string[]): string[] {
  const out: string[] = [];
  for (const raw of tags) {
    const t = raw
      .toLowerCase()
      .trim()
      .replace(/^#+/, "")
      .replace(/\s+/g, "-")
      .replace(/[^a-z0-9_-]/g, "")
      .slice(0, 24);
    if (t && !out.includes(t)) out.push(t);
    if (out.length >= 10) break;
  }
  return out;
}

export const TagsSchema = z.array(z.string().max(64)).max(20).transform(normalizeTags);

/** YYYY-MM-DD that is a real calendar date. */
export const LocalDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((s) => {
    const d = new Date(`${s}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
  }, "Invalid date");

/**
 * Logs are for things you saw recently: the client's local "today" must be
 * within the plausible timezone window of the server's UTC date, and you can
 * log for today or the previous day only (no back-filling streaks).
 */
export function assertLoggableDate(localDate: string) {
  const now = Date.now();
  const min = new Date(now - 2 * 864e5).toISOString().slice(0, 10); // yesterday in the furthest-behind zone
  const max = new Date(now + 15 * 3600e3).toISOString().slice(0, 10); // today in the furthest-ahead zone (UTC+14)
  if (localDate < min || localDate > max) {
    throw new ApiError("invalid_request", "You can only log reels for today or yesterday.");
  }
}

/* ── Serialization ─────────────────────────────────────────── */

export function toOwnerDTO(b: Bookmark, r: Reel, collectionIds: string[]): OwnerBookmarkDTO {
  return {
    ...toReelDTO(b, r),
    customTitle: b.customTitle,
    sourceTitle: r.title,
    metadataAvailable: r.metadataProvider !== "none",
    hidden: b.hidden,
    collectionIds,
  };
}

async function collectionIdsFor(bookmarkIds: string[]) {
  const map = new Map<string, string[]>();
  if (!bookmarkIds.length) return map;
  const db = await getDb();
  const rows = await db
    .select({ bookmarkId: schema.collectionItems.bookmarkId, collectionId: schema.collectionItems.collectionId })
    .from(schema.collectionItems)
    .where(inArray(schema.collectionItems.bookmarkId, bookmarkIds));
  for (const r of rows) map.set(r.bookmarkId, [...(map.get(r.bookmarkId) ?? []), r.collectionId]);
  return map;
}

export async function hydrate(rows: { b: Bookmark; r: Reel }[]): Promise<OwnerBookmarkDTO[]> {
  const ids = await collectionIdsFor(rows.map((x) => x.b.id));
  return rows.map(({ b, r }) => toOwnerDTO(b, r, ids.get(b.id) ?? []));
}

/* ── Reads ─────────────────────────────────────────────────── */

export type ListParams = {
  q?: string;
  category?: FeedCategoryKey | "none";
  tag?: string;
  collectionId?: string;
  platform?: "youtube" | "instagram";
  sort?: "newest" | "oldest" | "title" | "creator";
  cursor?: string;
  limit?: number;
};

export async function listBookmarks(ownerId: string, p: ListParams) {
  const db = await getDb();
  const B = schema.reelBookmarks;
  const R = schema.reels;
  const where: SQL[] = [eq(B.ownerId, ownerId)];
  const title = sql`coalesce(nullif(${B.customTitle}, ''), ${R.title}, '')`;
  if (p.q?.trim()) {
    const like = `%${p.q.trim().replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    where.push(
      sql`(${title} ilike ${like} or coalesce(${R.creatorName}, '') ilike ${like} or ${B.note} ilike ${like}
           or array_to_string(${B.tags}, ' ') ilike ${like})`,
    );
  }
  if (p.category === "none") where.push(sql`${B.category} is null`);
  else if (p.category) where.push(eq(B.category, p.category));
  if (p.tag) where.push(sql`${normalizeTags([p.tag])[0] ?? ""} = any(${B.tags})`);
  if (p.platform) where.push(eq(R.platform, p.platform));
  if (p.collectionId) {
    where.push(
      sql`exists (select 1 from collection_items ci where ci.bookmark_id = ${B.id} and ci.collection_id = ${p.collectionId})`,
    );
  }

  const order =
    p.sort === "oldest"
      ? [asc(B.savedAt), asc(B.id)]
      : p.sort === "title"
        ? [sql`lower(${title}) asc`, desc(B.savedAt)]
        : p.sort === "creator"
          ? [sql`lower(coalesce(${R.creatorName}, '~')) asc`, desc(B.savedAt)]
          : [desc(B.savedAt), desc(B.id)];

  const limit = Math.min(Math.max(p.limit ?? 24, 1), 60);
  const offset = Math.max(0, Number.parseInt(p.cursor ?? "0", 10) || 0);

  const rows = await db
    .select({ b: B, r: R })
    .from(B)
    .innerJoin(R, eq(R.id, B.reelId))
    .where(and(...where))
    .orderBy(...order)
    .limit(limit + 1)
    .offset(offset);

  const [{ total }] = await db
    .select({ total: sql<number>`count(*)`.mapWith(Number) })
    .from(B)
    .innerJoin(R, eq(R.id, B.reelId))
    .where(and(...where));

  const page = rows.slice(0, limit);
  return {
    items: await hydrate(page),
    total,
    nextCursor: rows.length > limit ? String(offset + limit) : null,
  };
}

export async function getOwnedBookmark(ownerId: string, id: string) {
  const db = await getDb();
  const [row] = await db
    .select({ b: schema.reelBookmarks, r: schema.reels })
    .from(schema.reelBookmarks)
    .innerJoin(schema.reels, eq(schema.reels.id, schema.reelBookmarks.reelId))
    .where(and(eq(schema.reelBookmarks.id, id), eq(schema.reelBookmarks.ownerId, ownerId)));
  if (!row) throw new ApiError("not_found", "That save doesn’t exist (or isn’t yours).");
  return row;
}

/** Resolve a URL to reel metadata without saving it (still caches the canonical reel row). */
export async function previewReel(ownerId: string, url: string): Promise<ReelPreviewDTO> {
  const reel = await resolveReel(url);
  const db = await getDb();
  const existing = await db.query.reelBookmarks.findFirst({
    where: and(eq(schema.reelBookmarks.ownerId, ownerId), eq(schema.reelBookmarks.reelId, reel.id)),
    columns: { id: true },
  });
  return {
    reelId: reel.id,
    url: reel.normalizedUrl,
    platform: reel.platform as ReelPreviewDTO["platform"],
    kind: reel.kind as ReelPreviewDTO["kind"],
    title: reel.title,
    creatorName: reel.creatorName,
    thumbnailUrl: reel.thumbnailUrl,
    metadataAvailable: reel.metadataProvider !== "none",
    existingBookmarkId: existing?.id ?? null,
  };
}

/* ── Writes ────────────────────────────────────────────────── */

/** Throws not_found unless every id is a collection owned by the user. Returns rows in the given order. */
export async function ownedCollections(ownerId: string, ids: string[]) {
  if (!ids.length) return [];
  const db = await getDb();
  const rows = await db
    .select({ id: schema.collections.id, defaultCategory: schema.collections.defaultCategory })
    .from(schema.collections)
    .where(and(eq(schema.collections.ownerId, ownerId), inArray(schema.collections.id, ids)));
  if (rows.length !== new Set(ids).size) throw new ApiError("not_found", "One of those collections doesn’t exist.");
  return ids.map((id) => rows.find((r) => r.id === id)!);
}

export async function addToCollections(bookmarkId: string, collectionIds: string[]) {
  if (!collectionIds.length) return;
  const db = await getDb();
  await db
    .insert(schema.collectionItems)
    .values(collectionIds.map((collectionId) => ({ collectionId, bookmarkId })))
    .onConflictDoNothing();
  await db
    .update(schema.collections)
    .set({ updatedAt: new Date() })
    .where(inArray(schema.collections.id, collectionIds));
}

export type SaveInput = {
  url: string;
  customTitle?: string | null;
  note?: string;
  category?: FeedCategoryKey | null;
  tags?: string[];
  collectionIds?: string[];
  log?: { localDate: string; reaction?: string } | null;
};

/**
 * Save a reel for the user. One bookmark per user per reel: saving again
 * returns the existing bookmark (existed: true), adds it to any newly chosen
 * collections, fills blank fields and merges tags — never overwrites.
 */
export async function saveBookmark(ownerId: string, input: SaveInput) {
  if (input.log) assertLoggableDate(input.log.localDate);
  const collections = await ownedCollections(ownerId, [...new Set(input.collectionIds ?? [])]);
  const reel = await resolveReel(input.url);
  const db = await getDb();

  const category =
    input.category ?? (collections.find((c) => c.defaultCategory)?.defaultCategory as FeedCategoryKey | undefined) ?? null;
  const customTitle = input.customTitle?.trim() || null;
  const note = input.note?.trim() ?? "";
  const tags = normalizeTags(input.tags ?? []);

  const [inserted] = await db
    .insert(schema.reelBookmarks)
    .values({ ownerId, reelId: reel.id, customTitle, note, category, tags })
    .onConflictDoNothing()
    .returning();

  let bookmark: Bookmark;
  let existed = false;
  if (inserted) {
    bookmark = inserted;
  } else {
    existed = true;
    const current = await db.query.reelBookmarks.findFirst({
      where: and(eq(schema.reelBookmarks.ownerId, ownerId), eq(schema.reelBookmarks.reelId, reel.id)),
    });
    if (!current) throw new ApiError("conflict", "Couldn’t save that right now. Please try again.");
    const patch: Partial<Bookmark> = {};
    if (!current.customTitle && customTitle) patch.customTitle = customTitle;
    if (!current.note && note) patch.note = note;
    if (!current.category && category) patch.category = category;
    const merged = normalizeTags([...current.tags, ...tags]);
    if (merged.length !== current.tags.length) patch.tags = merged;
    bookmark = Object.keys(patch).length
      ? (await db.update(schema.reelBookmarks).set(patch).where(eq(schema.reelBookmarks.id, current.id)).returning())[0]
      : current;
  }

  await addToCollections(bookmark.id, collections.map((c) => c.id));

  let logId: string | null = null;
  if (input.log) logId = await logBookmark(ownerId, bookmark.id, input.log.localDate, input.log.reaction ?? "");

  const [dto] = await hydrate([{ b: bookmark, r: reel }]);
  return { bookmark: dto, existed, logId };
}

/** Add a daily-log entry (one per bookmark per day — re-logging updates the reaction). */
export async function logBookmark(ownerId: string, bookmarkId: string, localDate: string, reaction: string) {
  assertLoggableDate(localDate);
  const db = await getDb();
  const existing = await db.query.dailyFeedLogs.findFirst({
    where: and(
      eq(schema.dailyFeedLogs.ownerId, ownerId),
      eq(schema.dailyFeedLogs.bookmarkId, bookmarkId),
      eq(schema.dailyFeedLogs.localDate, localDate),
    ),
  });
  const text = reaction.trim().slice(0, 280);
  if (existing) {
    if (text && text !== existing.reaction) {
      await db.update(schema.dailyFeedLogs).set({ reaction: text }).where(eq(schema.dailyFeedLogs.id, existing.id));
    }
    return existing.id;
  }
  const [row] = await db
    .insert(schema.dailyFeedLogs)
    .values({ ownerId, bookmarkId, localDate, reaction: text })
    .returning({ id: schema.dailyFeedLogs.id });
  return row.id;
}

export type BookmarkPatch = {
  customTitle?: string | null;
  note?: string;
  category?: FeedCategoryKey | null;
  tags?: string[];
  hidden?: boolean;
  /** Replace the set of collections this bookmark belongs to. */
  collectionIds?: string[];
};

export async function updateBookmark(ownerId: string, id: string, p: BookmarkPatch) {
  const { b } = await getOwnedBookmark(ownerId, id);
  const db = await getDb();
  const patch: Partial<Bookmark> = {};
  if (p.customTitle !== undefined) patch.customTitle = p.customTitle?.trim() || null;
  if (p.note !== undefined) patch.note = p.note.trim();
  if (p.category !== undefined) patch.category = p.category;
  if (p.tags !== undefined) patch.tags = normalizeTags(p.tags);
  if (p.hidden !== undefined) patch.hidden = p.hidden;
  if (Object.keys(patch).length) {
    await db.update(schema.reelBookmarks).set(patch).where(eq(schema.reelBookmarks.id, b.id));
  }
  if (p.collectionIds) {
    const wanted = await ownedCollections(ownerId, [...new Set(p.collectionIds)]);
    const wantedIds = wanted.map((c) => c.id);
    const current = (await collectionIdsFor([b.id])).get(b.id) ?? [];
    const remove = current.filter((c) => !wantedIds.includes(c));
    if (remove.length) {
      await db
        .delete(schema.collectionItems)
        .where(and(eq(schema.collectionItems.bookmarkId, b.id), inArray(schema.collectionItems.collectionId, remove)));
    }
    await addToCollections(b.id, wantedIds.filter((c) => !current.includes(c)));
  }
  const fresh = await getOwnedBookmark(ownerId, id);
  return (await hydrate([fresh]))[0];
}

export async function deleteBookmark(ownerId: string, id: string) {
  const db = await getDb();
  const res = await db
    .delete(schema.reelBookmarks)
    .where(and(eq(schema.reelBookmarks.id, id), eq(schema.reelBookmarks.ownerId, ownerId)))
    .returning({ id: schema.reelBookmarks.id });
  if (!res.length) throw new ApiError("not_found", "That save doesn’t exist (or isn’t yours).");
  // Clear dangling cover references.
  await db
    .update(schema.collections)
    .set({ coverBookmarkId: null })
    .where(and(eq(schema.collections.ownerId, ownerId), eq(schema.collections.coverBookmarkId, id)));
}
