import "server-only";
import sharp, { type OutputInfo } from "sharp";
import { and, eq, sql } from "drizzle-orm";
import { getDb, rowsOf, schema } from "./db";
import { ApiError } from "./http";
import { ownerVisible } from "./social/visibility";

export type MediaKind = "avatar" | "cover" | "room_photo";

const MAX_BYTES = 6 * 1024 * 1024;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "image/avif", "image/heic", "image/heif"]);
const SIZES: Record<MediaKind, { w: number; h: number; fit: "cover" | "inside" }> = {
  avatar: { w: 512, h: 512, fit: "cover" },
  cover: { w: 1600, h: 600, fit: "cover" },
  room_photo: { w: 1080, h: 1350, fit: "inside" },
};

/**
 * Store a user-uploaded image. It is decoded and re-encoded to WebP, which
 * strips ALL metadata (EXIF GPS coordinates, camera serials…), so uploads can
 * never leak a precise location.
 */
export async function saveImage(ownerId: string, kind: MediaKind, file: File) {
  if (!ALLOWED.has(file.type)) throw new ApiError("invalid_request", "Upload a JPG, PNG, WebP or HEIC image.");
  if (file.size > MAX_BYTES) throw new ApiError("invalid_request", "Images must be 6 MB or smaller.");
  const input = Buffer.from(await file.arrayBuffer());
  const s = SIZES[kind];
  let out: { data: Buffer; info: OutputInfo };
  try {
    out = await sharp(input, { limitInputPixels: 40_000_000 })
      .rotate() // honour orientation before metadata is dropped
      .resize(s.w, s.h, { fit: s.fit, withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });
  } catch {
    throw new ApiError("invalid_request", "That file couldn’t be read as an image.");
  }
  const db = await getDb();
  const [row] = await db
    .insert(schema.media)
    .values({ ownerId, kind, mime: "image/webp", bytes: out.data, width: out.info.width, height: out.info.height })
    .returning({ id: schema.media.id });
  return row.id;
}

/** Delete media the user owns (no-op otherwise). */
export async function deleteMedia(ownerId: string, id: string | null | undefined) {
  if (!id) return;
  const db = await getDb();
  await db.delete(schema.media).where(and(eq(schema.media.id, id), eq(schema.media.ownerId, ownerId)));
}

/**
 * Access rules
 *  - Owner: always.
 *  - avatar / cover: when the owner's profile is publicly visible to the viewer (privacy gate),
 *    or the viewer is matched with the owner in The Room.
 *  - room_photo: only for signed-in, age-verified, active Room members with no block either way,
 *    and only while the owner's Room profile is active + verified; or for an active (not
 *    unmatched) match with no block.
 */
export async function readMedia(id: string, viewerId: string | null) {
  const db = await getDb();
  const row = await db.query.media.findFirst({ where: eq(schema.media.id, id) });
  if (!row) return null;
  if (viewerId === row.ownerId) return row;

  if (row.kind === "avatar" || row.kind === "cover") {
    const visible = await db.execute(sql`select ${ownerVisible(sql`${row.ownerId}`, viewerId)} as ok`);
    if (first(visible)?.ok) return row;
    if (viewerId && (await matched(viewerId, row.ownerId))) return row;
    return null;
  }

  if (row.kind === "room_photo" && viewerId) {
    const res = await db.execute(sql`
      select 1 as ok
      from room_profiles owner_rp, room_profiles viewer_rp
      where owner_rp.user_id = ${row.ownerId} and owner_rp.photo_media_id = ${row.id}
        and owner_rp.active = true and owner_rp.age_verification = 'verified'
        and viewer_rp.user_id = ${viewerId} and viewer_rp.age_verification = 'verified'
        and not exists (select 1 from user_blocks b
          where (b.blocker_id = ${row.ownerId} and b.blocked_id = ${viewerId})
             or (b.blocker_id = ${viewerId} and b.blocked_id = ${row.ownerId}))`);
    if (first(res)?.ok) return row;
    // Active matches keep seeing each other's photo in chat even if one pauses discovery.
    if ((await matched(viewerId, row.ownerId)) && !(await blockedPair(viewerId, row.ownerId))) return row;
  }
  return null;
}

async function blockedPair(a: string, b: string) {
  const db = await getDb();
  const res = await db.execute(sql`select 1 as ok from user_blocks
    where (blocker_id = ${a} and blocked_id = ${b}) or (blocker_id = ${b} and blocked_id = ${a})`);
  return Boolean(first(res)?.ok);
}

async function matched(a: string, b: string) {
  const db = await getDb();
  const [lo, hi] = a < b ? [a, b] : [b, a];
  const res = await db.execute(
    sql`select 1 as ok from room_matches where user_a = ${lo} and user_b = ${hi} and unmatched_at is null`,
  );
  return Boolean(first(res)?.ok);
}

function first(res: unknown) {
  return rowsOf<{ ok: unknown }>(res)[0];
}

export function mediaUrl(id: string | null | undefined) {
  return id ? `/api/media/${id}` : null;
}
