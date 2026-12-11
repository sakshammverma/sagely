import * as z from "zod/v4";
import { and, eq, isNull, or, sql } from "drizzle-orm";
import { requireUser } from "@/server/auth";
import { getDb, schema } from "@/server/db";
import { ApiError, handle, readJson } from "@/server/http";
import { limit } from "@/server/rate-limit";

/** Either the opaque user id (Room, messages) or a public username (profile pages — avoids exposing ids in HTML). */
const Body = z
  .object({ userId: z.string().min(1).max(64).optional(), username: z.string().trim().toLowerCase().min(1).max(32).optional() })
  .refine((b) => Boolean(b.userId || b.username));

async function resolveUserId(b: { userId?: string; username?: string }) {
  if (b.userId) return b.userId;
  const db = await getDb();
  const p = await db.query.userProfiles.findFirst({ where: eq(schema.userProfiles.username, b.username!), columns: { userId: true } });
  if (!p) throw new ApiError("not_found", "That account no longer exists.");
  return p.userId;
}

/**
 * Block a user (idempotent). Effects: hides each from the other everywhere
 * (enforced by the privacy gate), removes follows both ways, and ends any
 * Room match between them.
 */
export async function POST(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    await limit(`block:${user.id}`, 100, 86400);
    const body = await readJson(req, Body);
    const userId = await resolveUserId(body);
    // Blocks by username come from public pages; by opaque id from The Room / messages.
    const source = body.username ? "profile" : "room";
    if (userId === user.id) throw new ApiError("invalid_request", "You can’t block yourself.");
    const db = await getDb();
    const exists = await db.query.user.findFirst({ where: eq(schema.user.id, userId), columns: { id: true } });
    if (!exists) throw new ApiError("not_found", "That account no longer exists.");

    await db.insert(schema.userBlocks).values({ blockerId: user.id, blockedId: userId, source }).onConflictDoNothing();
    await db
      .delete(schema.profileFollowers)
      .where(
        or(
          and(eq(schema.profileFollowers.followerId, user.id), eq(schema.profileFollowers.followingId, userId)),
          and(eq(schema.profileFollowers.followerId, userId), eq(schema.profileFollowers.followingId, user.id)),
        ),
      );
    const [a, b] = user.id < userId ? [user.id, userId] : [userId, user.id];
    await db
      .update(schema.roomMatches)
      .set({ unmatchedAt: sql`now()`, unmatchedBy: user.id })
      .where(and(eq(schema.roomMatches.userA, a), eq(schema.roomMatches.userB, b), isNull(schema.roomMatches.unmatchedAt)));
    return Response.json({ ok: true, blocked: true });
  });
}

export async function DELETE(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    const userId = await resolveUserId(await readJson(req, Body));
    const db = await getDb();
    await db
      .delete(schema.userBlocks)
      .where(and(eq(schema.userBlocks.blockerId, user.id), eq(schema.userBlocks.blockedId, userId)));
    return Response.json({ ok: true, blocked: false });
  });
}
