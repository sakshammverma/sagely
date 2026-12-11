import "server-only";
import { and, asc, desc, eq, getTableColumns, sql } from "drizzle-orm";
import type { CollectionDTO, CoverStyle } from "@/components/feed/types";
import { SUGGESTED_COLLECTIONS, type FeedCategoryKey } from "@/lib/feed-categories";
import type { CollectionVisibility } from "@/lib/social-types";
import { getDb, schema } from "../db";
import { ApiError } from "../http";
import { addToCollections, getOwnedBookmark } from "./bookmarks";

export const MAX_COLLECTIONS = 200;
export const COVER_STYLES: CoverStyle[] = ["forest", "cream", "sage", "ink"];

const C = schema.collections;

export function slugify(name: string) {
  const s = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/-+$/g, "");
  return s || "collection";
}

async function uniqueSlug(ownerId: string, name: string, exceptId?: string) {
  const db = await getDb();
  const base = slugify(name);
  const taken = new Set(
    (
      await db
        .select({ slug: C.slug, id: C.id })
        .from(C)
        .where(and(eq(C.ownerId, ownerId), sql`${C.slug} like ${`${base}%`}`))
    )
      .filter((r) => r.id !== exceptId)
      .map((r) => r.slug),
  );
  if (!taken.has(base)) return base;
  for (let i = 2; i < 1000; i++) if (!taken.has(`${base}-${i}`)) return `${base}-${i}`;
  return `${base}-${crypto.randomUUID().slice(0, 6)}`;
}

function newShareToken() {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 16);
}

/* ── Reads ─────────────────────────────────────────────────── */

// Subqueries reference the outer row by qualified name (Drizzle renders bare column names here).
const extras = {
  itemCount: sql<number>`(select count(*) from collection_items ci where ci.collection_id = collections.id)`.mapWith(Number),
  hiddenCount: sql<number>`(select count(*) from collection_items ci
      join reel_bookmarks b on b.id = ci.bookmark_id
      where ci.collection_id = collections.id and b.hidden = true)`.mapWith(Number),
  coverUrl: sql<string | null>`coalesce(
      (select r.thumbnail_url from collection_items ci
         join reel_bookmarks b on b.id = ci.bookmark_id join reels r on r.id = b.reel_id
        where ci.collection_id = collections.id and b.id = collections.cover_bookmark_id),
      (select r.thumbnail_url from collection_items ci
         join reel_bookmarks b on b.id = ci.bookmark_id join reels r on r.id = b.reel_id
        where ci.collection_id = collections.id and r.thumbnail_url is not null
        order by ci.added_at desc limit 1))`,
};

type Row = typeof C.$inferSelect & { itemCount: number; hiddenCount: number; coverUrl: string | null };

function toDTO(r: Row): CollectionDTO {
  return {
    id: r.id,
    name: r.name,
    slug: r.slug,
    description: r.description,
    visibility: r.visibility as CollectionVisibility,
    shareToken: r.shareToken,
    coverStyle: (COVER_STYLES.includes(r.coverStyle as CoverStyle) ? r.coverStyle : "forest") as CoverStyle,
    coverBookmarkId: r.coverBookmarkId,
    coverUrl: r.coverUrl,
    defaultCategory: (r.defaultCategory as FeedCategoryKey | null) ?? null,
    itemCount: r.itemCount,
    hiddenCount: r.hiddenCount,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

export async function listCollections(ownerId: string) {
  const db = await getDb();
  const rows = await db
    .select({ ...getTableColumns(C), ...extras })
    .from(C)
    .where(eq(C.ownerId, ownerId))
    .orderBy(asc(C.position), desc(C.updatedAt));
  return rows.map(toDTO);
}

export async function getCollection(ownerId: string, id: string) {
  const db = await getDb();
  const [row] = await db
    .select({ ...getTableColumns(C), ...extras })
    .from(C)
    .where(and(eq(C.id, id), eq(C.ownerId, ownerId)));
  if (!row) throw new ApiError("not_found", "That collection doesn’t exist (or isn’t yours).");
  return toDTO(row);
}

/* ── Writes ────────────────────────────────────────────────── */

export type CollectionInput = {
  name: string;
  description?: string;
  visibility?: CollectionVisibility;
  defaultCategory?: FeedCategoryKey | null;
  coverStyle?: CoverStyle;
};

async function assertUnderLimit(ownerId: string, adding = 1) {
  const db = await getDb();
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)`.mapWith(Number) })
    .from(C)
    .where(eq(C.ownerId, ownerId));
  if (n + adding > MAX_COLLECTIONS) {
    throw new ApiError("invalid_request", `You can have up to ${MAX_COLLECTIONS} collections.`);
  }
  return n;
}

export async function createCollection(ownerId: string, input: CollectionInput) {
  const count = await assertUnderLimit(ownerId);
  const db = await getDb();
  const name = input.name.trim();
  const [row] = await db
    .insert(C)
    .values({
      ownerId,
      name,
      slug: await uniqueSlug(ownerId, name),
      description: input.description?.trim() ?? "",
      visibility: input.visibility ?? "private",
      defaultCategory: input.defaultCategory ?? null,
      coverStyle: input.coverStyle ?? "forest",
      position: count,
    })
    .returning({ id: C.id });
  return getCollection(ownerId, row.id);
}

/** Create collections from SUGGESTED_COLLECTIONS (explicit user choice). Skips names that already exist. */
export async function createSuggested(ownerId: string, names: string[]) {
  const picks = SUGGESTED_COLLECTIONS.filter((s) => names.includes(s.name));
  if (!picks.length) throw new ApiError("invalid_request", "Choose at least one collection.");
  const existing = new Set((await listCollections(ownerId)).map((c) => c.name.toLowerCase()));
  const out = [];
  for (const s of picks) {
    if (existing.has(s.name.toLowerCase())) continue;
    out.push(await createCollection(ownerId, { name: s.name, description: s.description, defaultCategory: s.category }));
  }
  return out;
}

export type CollectionPatch = Partial<CollectionInput> & {
  coverBookmarkId?: string | null;
  rotateShareToken?: boolean;
};

export async function updateCollection(ownerId: string, id: string, p: CollectionPatch) {
  const current = await getCollection(ownerId, id);
  const db = await getDb();
  const patch: Partial<typeof C.$inferInsert> = {};
  if (p.name !== undefined && p.name.trim() !== current.name) {
    patch.name = p.name.trim();
    patch.slug = await uniqueSlug(ownerId, patch.name, id);
  }
  if (p.description !== undefined) patch.description = p.description.trim();
  if (p.visibility !== undefined) patch.visibility = p.visibility;
  if (p.defaultCategory !== undefined) patch.defaultCategory = p.defaultCategory;
  if (p.coverStyle !== undefined) patch.coverStyle = p.coverStyle;
  if (p.coverBookmarkId !== undefined) {
    if (p.coverBookmarkId) {
      const inIt = await db.query.collectionItems.findFirst({
        where: and(eq(schema.collectionItems.collectionId, id), eq(schema.collectionItems.bookmarkId, p.coverBookmarkId)),
      });
      if (!inIt) throw new ApiError("invalid_request", "The cover must be one of this collection’s items.");
    }
    patch.coverBookmarkId = p.coverBookmarkId;
  }
  if (p.rotateShareToken) patch.shareToken = newShareToken();
  if (Object.keys(patch).length) {
    patch.updatedAt = new Date();
    await db.update(C).set(patch).where(and(eq(C.id, id), eq(C.ownerId, ownerId)));
  }
  return getCollection(ownerId, id);
}

/** Deletes the collection only — the saves stay in My Feed. */
export async function deleteCollection(ownerId: string, id: string) {
  const db = await getDb();
  const res = await db.delete(C).where(and(eq(C.id, id), eq(C.ownerId, ownerId))).returning({ id: C.id });
  if (!res.length) throw new ApiError("not_found", "That collection doesn’t exist (or isn’t yours).");
}

export async function addItem(ownerId: string, collectionId: string, bookmarkId: string) {
  await getCollection(ownerId, collectionId);
  await getOwnedBookmark(ownerId, bookmarkId);
  await addToCollections(bookmarkId, [collectionId]);
  return getCollection(ownerId, collectionId);
}

export async function removeItem(ownerId: string, collectionId: string, bookmarkId: string) {
  const col = await getCollection(ownerId, collectionId);
  const db = await getDb();
  await db
    .delete(schema.collectionItems)
    .where(and(eq(schema.collectionItems.collectionId, collectionId), eq(schema.collectionItems.bookmarkId, bookmarkId)));
  const patch: Partial<typeof C.$inferInsert> = { updatedAt: new Date() };
  if (col.coverBookmarkId === bookmarkId) patch.coverBookmarkId = null;
  await db.update(C).set(patch).where(eq(C.id, collectionId));
  return getCollection(ownerId, collectionId);
}
