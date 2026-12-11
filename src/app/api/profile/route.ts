import * as z from "zod/v4";
import { connection } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { CATEGORY_KEYS } from "@/lib/feed-categories";
import { requireUser } from "@/server/auth";
import { getDb, rowsOf, schema } from "@/server/db";
import { ApiError, handle, readJson } from "@/server/http";
import { deleteMedia, mediaUrl } from "@/server/media";
import { limit } from "@/server/rate-limit";
import { isUsernameAllowed } from "@/server/social/profile-bootstrap";
import { REEL_COLUMNS, inList, rowToReel } from "@/server/social/profiles";
import { bookmarkPublic } from "@/server/social/visibility";

/** The signed-in user's editable profile, privacy settings and the public items they can feature. */
export async function GET() {
  await connection();
  return handle(async () => {
    const user = await requireUser();
    const db = await getDb();
    const profile = await db.query.userProfiles.findFirst({ where: eq(schema.userProfiles.userId, user.id) });
    const privacy = await db.query.userPrivacySettings.findFirst({ where: eq(schema.userPrivacySettings.userId, user.id) });
    if (!profile || !privacy) throw new ApiError("not_found", "Your profile isn’t set up yet. Try signing out and in again.");

    const publicCollections = rowsOf<{ id: string; name: string; slug: string }>(
      await db.execute(sql`
        select col.id, col.name, col.slug from collections col
        where col.owner_id = ${user.id} and col.visibility = 'public' order by col.position, col.updated_at desc`),
    );
    const publicReels = rowsOf<Parameters<typeof rowToReel>[0]>(
      await db.execute(sql`
        select ${REEL_COLUMNS} from reel_bookmarks bm join reels rl on rl.id = bm.reel_id
        where bm.owner_id = ${user.id} and ${bookmarkPublic(sql`bm.id`, sql`bm.hidden`)}
        order by bm.saved_at desc limit 60`),
    ).map((r) => rowToReel(r));

    return Response.json({
      ok: true,
      profile: {
        username: profile.username,
        displayName: profile.displayName,
        bio: profile.bio,
        avatarMediaId: profile.avatarMediaId,
        coverMediaId: profile.coverMediaId,
        avatarUrl: mediaUrl(profile.avatarMediaId),
        coverUrl: mediaUrl(profile.coverMediaId),
        interests: profile.interests,
        theme: profile.theme,
        featuredCollectionId: profile.featuredCollectionId,
        featuredBookmarkIds: profile.featuredBookmarkIds,
      },
      privacy: {
        profilePrivate: privacy.profilePrivate,
        discoverable: privacy.discoverable,
        recapsPublic: privacy.recapsPublic,
      },
      options: { publicCollections, publicReels },
    });
  });
}

const Patch = z.object({
  displayName: z.string().trim().min(1).max(60).optional(),
  username: z.string().trim().toLowerCase().optional(),
  bio: z.string().max(280).optional(),
  avatarMediaId: z.string().max(64).nullable().optional(),
  coverMediaId: z.string().max(64).nullable().optional(),
  interests: z.array(z.enum(CATEGORY_KEYS as [string, ...string[]])).max(6).optional(),
  theme: z.enum(["forest", "cream", "sage", "ink"]).optional(),
  featuredCollectionId: z.string().max(64).nullable().optional(),
  featuredBookmarkIds: z.array(z.string().max(64)).max(6).optional(),
});

export async function PATCH(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    await limit(`profile-edit:${user.id}`, 60, 3600);
    const body = await readJson(req, Patch);
    const db = await getDb();
    const current = await db.query.userProfiles.findFirst({ where: eq(schema.userProfiles.userId, user.id) });
    if (!current) throw new ApiError("not_found", "Profile not found.");
    const update: Partial<typeof schema.userProfiles.$inferInsert> = {};
    const toDelete: string[] = [];

    if (body.displayName !== undefined) update.displayName = body.displayName;
    if (body.bio !== undefined) update.bio = body.bio.trim();
    if (body.interests !== undefined) update.interests = [...new Set(body.interests)];
    if (body.theme !== undefined) update.theme = body.theme;

    if (body.username !== undefined && body.username !== current.username) {
      if (!isUsernameAllowed(body.username)) {
        throw new ApiError("invalid_request", "Usernames are 3–24 characters: lowercase letters, numbers and underscores. Some names are reserved.");
      }
      await limit(`username-change:${user.id}`, 5, 86400, "You can change your username up to 5 times a day.");
      const taken = await db.query.userProfiles.findFirst({ where: eq(schema.userProfiles.username, body.username) });
      if (taken) throw new ApiError("conflict", "That username is taken.");
      update.username = body.username;
    }

    for (const [field, kind] of [
      ["avatarMediaId", "avatar"],
      ["coverMediaId", "cover"],
    ] as const) {
      const next = body[field];
      if (next === undefined || next === current[field]) continue;
      if (next !== null) {
        const m = await db.query.media.findFirst({
          where: and(eq(schema.media.id, next), eq(schema.media.ownerId, user.id), eq(schema.media.kind, kind)),
          columns: { id: true },
        });
        if (!m) throw new ApiError("invalid_request", "That image wasn’t found. Upload it again.");
      }
      update[field] = next;
      if (current[field]) toDelete.push(current[field]!);
    }

    if (body.featuredCollectionId !== undefined) {
      if (body.featuredCollectionId) {
        const col = await db.query.collections.findFirst({
          where: and(
            eq(schema.collections.id, body.featuredCollectionId),
            eq(schema.collections.ownerId, user.id),
            eq(schema.collections.visibility, "public"),
          ),
          columns: { id: true },
        });
        if (!col) throw new ApiError("invalid_request", "Only your public collections can be featured.");
      }
      update.featuredCollectionId = body.featuredCollectionId;
    }

    if (body.featuredBookmarkIds !== undefined) {
      const ids = [...new Set(body.featuredBookmarkIds)];
      if (ids.length) {
        const ok = rowsOf<{ id: string }>(
          await db.execute(sql`
            select bm.id from reel_bookmarks bm
            where bm.owner_id = ${user.id} and bm.id in (${inList(ids)})
              and ${bookmarkPublic(sql`bm.id`, sql`bm.hidden`)}`),
        );
        if (ok.length !== ids.length) {
          throw new ApiError("invalid_request", "Only saves inside a public collection (and not hidden) can be featured.");
        }
      }
      update.featuredBookmarkIds = ids;
    }

    if (Object.keys(update).length) {
      await db.update(schema.userProfiles).set(update).where(eq(schema.userProfiles.userId, user.id));
    }
    for (const id of toDelete) await deleteMedia(user.id, id);
    return Response.json({ ok: true });
  });
}
