import "server-only";
import { and, eq, or } from "drizzle-orm";
import { getDb, schema } from "../db";

/** True if either user has blocked the other. */
export async function isBlockedEitherWay(a: string, b: string) {
  const db = await getDb();
  const row = await db.query.userBlocks.findFirst({
    where: or(
      and(eq(schema.userBlocks.blockerId, a), eq(schema.userBlocks.blockedId, b)),
      and(eq(schema.userBlocks.blockerId, b), eq(schema.userBlocks.blockedId, a)),
    ),
  });
  return Boolean(row);
}

export type NotificationKind = "follow" | "room_like" | "room_match" | "room_message" | "report_update";

/** Create an in-app notification (skipped when a block exists between the two users). */
export async function notify(
  userId: string,
  kind: NotificationKind,
  opts: { actorId?: string | null; entityId?: string | null; data?: Record<string, unknown> } = {},
) {
  if (opts.actorId && opts.actorId === userId) return;
  if (opts.actorId && (await isBlockedEitherWay(userId, opts.actorId))) return;
  const db = await getDb();
  await db.insert(schema.notifications).values({
    userId,
    kind,
    actorId: opts.actorId ?? null,
    entityId: opts.entityId ?? null,
    data: opts.data ?? {},
  });
}
