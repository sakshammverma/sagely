import * as z from "zod/v4";
import { and, eq, sql } from "drizzle-orm";
import { requireUser } from "@/server/auth";
import { getDb, rowsOf, schema } from "@/server/db";
import { ApiError, handle, readJson } from "@/server/http";
import { limit } from "@/server/rate-limit";
import { notify } from "@/server/social/safety";
import { ownerVisible } from "@/server/social/visibility";

const Body = z.object({ username: z.string().trim().toLowerCase().min(1).max(32) });

/** Resolve a username the viewer is allowed to see (private / suspended / blocked → not found). */
async function visibleTarget(username: string, viewerId: string) {
  const db = await getDb();
  const [row] = rowsOf<{ user_id: string }>(
    await db.execute(sql`
      select prof.user_id from user_profiles prof
      where prof.username = ${username} and ${ownerVisible(sql`prof.user_id`, viewerId)} limit 1`),
  );
  if (!row) throw new ApiError("not_found", "That profile isn’t available.");
  if (row.user_id === viewerId) throw new ApiError("invalid_request", "You can’t follow yourself.");
  return row.user_id;
}

async function counts(userId: string) {
  const db = await getDb();
  const [r] = rowsOf<{ followers: number }>(
    await db.execute(sql`select count(*)::int as followers from profile_followers f where f.following_id = ${userId}`),
  );
  return Number(r?.followers ?? 0);
}

export async function POST(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    await limit(`follow:${user.id}`, 200, 86400, "You’ve followed a lot of people today. Try again tomorrow.");
    const { username } = await readJson(req, Body);
    const targetId = await visibleTarget(username, user.id);
    const db = await getDb();
    const inserted = await db
      .insert(schema.profileFollowers)
      .values({ followerId: user.id, followingId: targetId })
      .onConflictDoNothing()
      .returning({ id: schema.profileFollowers.followerId });
    if (inserted.length) await notify(targetId, "follow", { actorId: user.id });
    return Response.json({ ok: true, following: true, followers: await counts(targetId) });
  });
}

export async function DELETE(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    const { username } = await readJson(req, Body);
    const db = await getDb();
    const target = await db.query.userProfiles.findFirst({
      where: eq(schema.userProfiles.username, username),
      columns: { userId: true },
    });
    if (target) {
      await db
        .delete(schema.profileFollowers)
        .where(and(eq(schema.profileFollowers.followerId, user.id), eq(schema.profileFollowers.followingId, target.userId)));
    }
    return Response.json({ ok: true, following: false, followers: target ? await counts(target.userId) : 0 });
  });
}
