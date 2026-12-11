import "server-only";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { getDb, rowsOf, schema } from "../db";
import { mediaUrl } from "../media";
import { ownerVisible } from "../social/visibility";
import type { NotificationItem } from "@/components/room/types";

const N = schema.notifications;

/** In-app notifications, newest first. Actors blocked in either direction are excluded. */
export async function listNotifications(userId: string, limit = 60): Promise<NotificationItem[]> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(N)
    .where(
      and(
        eq(N.userId, userId),
        sql`(${N.actorId} is null or not exists (select 1 from user_blocks bl
          where (bl.blocker_id = ${userId} and bl.blocked_id = ${N.actorId})
             or (bl.blocker_id = ${N.actorId} and bl.blocked_id = ${userId})))`,
      ),
    )
    .orderBy(desc(N.createdAt))
    .limit(limit);

  const actorIds = [...new Set(rows.map((r) => r.actorId).filter((x): x is string => Boolean(x)))];
  const publicActors = new Map<string, { username: string; displayName: string; avatar: string | null }>();
  const roomActors = new Map<string, { name: string; photo: string | null }>();
  if (actorIds.length) {
    // Public profile identity — only if visible to the viewer (privacy gate).
    const up = schema.userProfiles;
    const pub = await db
      .select({ id: up.userId, username: up.username, displayName: up.displayName, avatar: up.avatarMediaId })
      .from(up)
      .where(and(inArray(up.userId, actorIds), ownerVisible(up.userId, userId)));
    for (const p of pub) publicActors.set(p.id, { username: p.username, displayName: p.displayName, avatar: mediaUrl(p.avatar) });

    // Room identity — only if the viewer is a verified member themselves.
    const meVerified = rowsOf<{ ok: number }>(
      await db.execute(sql`select 1 as ok from room_profiles where user_id = ${userId} and age_verification = 'verified'`),
    ).length;
    if (meVerified) {
      const rp = schema.roomProfiles;
      const room = await db
        .select({ id: rp.userId, name: rp.displayName, photo: rp.photoMediaId, active: rp.active })
        .from(rp)
        .where(and(inArray(rp.userId, actorIds), eq(rp.ageVerification, "verified")));
      for (const r of room) roomActors.set(r.id, { name: r.name, photo: r.active ? mediaUrl(r.photo) : null });
    }
  }

  return rows.map((r) => {
    const base = { id: r.id, kind: r.kind as NotificationItem["kind"], createdAt: r.createdAt.toISOString(), read: Boolean(r.readAt) };
    if (r.kind === "follow") {
      const a = r.actorId ? publicActors.get(r.actorId) : undefined;
      return {
        ...base,
        text: a ? `${a.displayName} started following you` : "Someone started following you",
        href: a ? `/u/${a.username}` : null,
        actor: a ? { name: a.displayName, avatarUrl: a.avatar } : null,
      };
    }
    if (r.kind === "report_update") {
      return { ...base, text: "Thanks — a moderator has reviewed your report.", href: null, actor: null };
    }
    const a = r.actorId ? roomActors.get(r.actorId) : undefined;
    const name = a?.name ?? "Someone";
    const actor = a ? { name: a.name, avatarUrl: a.photo } : null;
    if (r.kind === "room_like") return { ...base, text: `${name} wants to connect with you in The Room`, href: "/app/room/requests", actor };
    if (r.kind === "room_match") {
      return { ...base, text: `You and ${name} matched — say hello`, href: r.entityId ? `/app/messages/${r.entityId}` : "/app/room/matches", actor };
    }
    return { ...base, text: `New message from ${name}`, href: r.entityId ? `/app/messages/${r.entityId}` : "/app/messages", actor };
  });
}

export async function markRead(userId: string, sel: { all: true } | { ids: string[] } | { kinds: string[] }) {
  const db = await getDb();
  const filter =
    "all" in sel ? undefined : "ids" in sel ? inArray(N.id, sel.ids.length ? sel.ids : ["-"]) : inArray(N.kind, sel.kinds);
  await db
    .update(N)
    .set({ readAt: new Date() })
    .where(and(eq(N.userId, userId), isNull(N.readAt), filter));
}
