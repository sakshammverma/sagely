import "server-only";
import { and, arrayOverlaps, desc, eq, inArray, isNotNull, ne, or, sql } from "drizzle-orm";
import { getDb, schema } from "../db";
import { ApiError } from "../http";
import { deleteMedia, mediaUrl } from "../media";
import { toReelDTO } from "../social/dto";
import { notify } from "../social/safety";
import { bookmarkPublic, ownerVisible } from "../social/visibility";
import { ageFromBirthDate, MIN_AGE } from "./age";
import { computeCompatibility, type CompatInput } from "./compatibility";
import type {
  Compatibility,
  ConnectionType,
  Gender,
  OwnRoomProfile,
  RoomCard,
  RoomStatus,
} from "@/components/room/types";
import type { FeedCategoryKey } from "@/lib/feed-categories";
import type { ReelDTO } from "@/lib/social-types";

const rp = schema.roomProfiles;
export type RoomRow = typeof rp.$inferSelect;

/* ─────────────────────────── Profiles & membership ─────────────────────────── */

export async function getRoomRow(userId: string) {
  const db = await getDb();
  return (await db.query.roomProfiles.findFirst({ where: eq(rp.userId, userId) })) ?? null;
}

export function roomStatus(row: RoomRow | null): RoomStatus {
  if (!row) return "needs_consent";
  if (row.ageVerification === "failed") return "failed";
  if (row.ageVerification !== "verified") return "needs_verification";
  if (!row.connectionTypes.length) return "needs_profile";
  return "ready";
}

async function isSuspended(userId: string) {
  const db = await getDb();
  const p = await db.query.userProfiles.findFirst({
    where: eq(schema.userProfiles.userId, userId),
    columns: { suspendedAt: true },
  });
  return Boolean(p?.suspendedAt);
}

/**
 * The caller must be a verified adult Room member (and not suspended).
 * `needActive` additionally requires a complete, un-paused profile (for discovery/likes).
 */
export async function requireMember(userId: string, opts: { needActive?: boolean } = {}) {
  const row = await getRoomRow(userId);
  if (!row || row.ageVerification !== "verified" || !(ageFromBirthDate(row.birthDate) >= MIN_AGE)) {
    throw new ApiError("forbidden", "The Room is only available to age-verified adults who have joined.");
  }
  if (await isSuspended(userId)) throw new ApiError("forbidden", "Your account is suspended.");
  if (opts.needActive) {
    if (!row.connectionTypes.length) throw new ApiError("forbidden", "Finish your Room profile first.");
    if (!row.active) throw new ApiError("forbidden", "Your Room profile is paused. Resume it to discover people.");
  }
  return row;
}

export function toOwnProfile(row: RoomRow): OwnRoomProfile {
  return {
    displayName: row.displayName,
    photoMediaId: row.photoMediaId,
    photoUrl: mediaUrl(row.photoMediaId),
    birthDate: row.birthDate,
    age: ageFromBirthDate(row.birthDate),
    ageVerification: row.ageVerification as OwnRoomProfile["ageVerification"],
    verificationMethod: row.verificationMethod,
    intro: row.intro,
    interests: row.interests as FeedCategoryKey[],
    hobbies: row.hobbies,
    connectionTypes: row.connectionTypes as ConnectionType[],
    gender: (row.gender as Gender | null) ?? null,
    interestedIn: row.interestedIn as Gender[],
    city: row.city,
    favoriteBookmarkIds: row.favoriteBookmarkIds,
    active: row.active,
  };
}

/** The user's own public saves (privacy gate), newest first. */
export async function ownPublicSaves(userId: string, max = 60): Promise<ReelDTO[]> {
  const db = await getDb();
  const b = schema.reelBookmarks;
  const rows = await db
    .select({ b, r: schema.reels })
    .from(b)
    .innerJoin(schema.reels, eq(schema.reels.id, b.reelId))
    .where(and(eq(b.ownerId, userId), bookmarkPublic(b.id, b.hidden)))
    .orderBy(desc(b.savedAt))
    .limit(max);
  return rows.map((x) => toReelDTO(x.b, x.r));
}

/** Public favorites for Room cards (re-checked at read time; items made private disappear). */
async function favoritesFor(rows: RoomRow[]): Promise<Map<string, ReelDTO[]>> {
  const out = new Map<string, ReelDTO[]>();
  const ids = rows.flatMap((r) => r.favoriteBookmarkIds.slice(0, 6));
  if (!ids.length) return out;
  const db = await getDb();
  const b = schema.reelBookmarks;
  const found = await db
    .select({ b, r: schema.reels })
    .from(b)
    .innerJoin(schema.reels, eq(schema.reels.id, b.reelId))
    .where(and(inArray(b.id, ids), bookmarkPublic(b.id, b.hidden)));
  const byId = new Map(found.map((x) => [x.b.id, x]));
  for (const row of rows) {
    const list: ReelDTO[] = [];
    for (const id of row.favoriteBookmarkIds.slice(0, 6)) {
      const x = byId.get(id);
      if (x && x.b.ownerId === row.userId) list.push(toReelDTO(x.b, x.r));
    }
    out.set(row.userId, list);
  }
  return out;
}

/** category → count of each user's PUBLIC saves (privacy gate; private profiles contribute nothing). */
export async function publicCategoryCounts(userIds: string[]) {
  const out = new Map<string, Map<string, number>>();
  if (!userIds.length) return out;
  const db = await getDb();
  const b = schema.reelBookmarks;
  const rows = await db
    .select({ owner: b.ownerId, category: b.category, n: sql<number>`count(*)::int` })
    .from(b)
    .where(
      and(
        inArray(b.ownerId, userIds),
        isNotNull(b.category),
        bookmarkPublic(b.id, b.hidden),
        ownerVisible(b.ownerId, null),
      ),
    )
    .groupBy(b.ownerId, b.category);
  for (const r of rows) {
    if (!r.category) continue;
    if (!out.has(r.owner)) out.set(r.owner, new Map());
    out.get(r.owner)!.set(r.category, Number(r.n));
  }
  return out;
}

/**
 * Connection types two members have in common. "dating" only counts when both
 * chose it AND each person's optional interested-in preference includes the
 * other's stated gender (a preference set without the other's gender = no match).
 */
export function sharedConnectionTypes(a: RoomRow, b: RoomRow): ConnectionType[] {
  const out: ConnectionType[] = [];
  for (const t of a.connectionTypes as ConnectionType[]) {
    if (!b.connectionTypes.includes(t)) continue;
    if (t === "dating" && !(datingOk(a, b) && datingOk(b, a))) continue;
    out.push(t);
  }
  return out;
}
function datingOk(viewer: RoomRow, other: RoomRow) {
  if (!viewer.interestedIn.length) return true;
  return Boolean(other.gender && viewer.interestedIn.includes(other.gender));
}

function compatInput(row: RoomRow, cats: Map<string, Map<string, number>>): CompatInput {
  return {
    interests: row.interests,
    hobbies: row.hobbies,
    city: row.city,
    publicCategories: cats.get(row.userId) ?? new Map(),
  };
}

export async function compatibilityBetween(a: RoomRow, b: RoomRow): Promise<Compatibility> {
  const cats = await publicCategoryCounts([a.userId, b.userId]);
  return computeCompatibility(compatInput(a, cats), compatInput(b, cats), sharedConnectionTypes(a, b));
}

/** Room photo URL — only while the owner's profile is active (media rules hide paused photos). */
function photoUrlFor(row: RoomRow) {
  return row.active ? mediaUrl(row.photoMediaId) : null;
}

export async function buildCards(viewer: RoomRow, rows: RoomRow[]): Promise<RoomCard[]> {
  if (!rows.length) return [];
  const [cats, favs] = await Promise.all([
    publicCategoryCounts([viewer.userId, ...rows.map((r) => r.userId)]),
    favoritesFor(rows),
  ]);
  const me = compatInput(viewer, cats);
  return rows.map((row) => {
    const shared = sharedConnectionTypes(viewer, row);
    return {
      userId: row.userId,
      displayName: row.displayName,
      age: ageFromBirthDate(row.birthDate),
      city: row.city,
      photoUrl: photoUrlFor(row),
      intro: row.intro,
      interests: row.interests as FeedCategoryKey[],
      hobbies: row.hobbies,
      sharedConnectionTypes: shared,
      favorites: favs.get(row.userId) ?? [],
      compatibility: computeCompatibility(me, compatInput(row, cats), shared),
    };
  });
}

/* ─────────────────────────────── Discovery ─────────────────────────────── */

const notBlockedSql = (me: string) => sql`not exists (
  select 1 from user_blocks bl
  where (bl.blocker_id = ${me} and bl.blocked_id = ${rp.userId})
     or (bl.blocker_id = ${rp.userId} and bl.blocked_id = ${me}))`;

/** Base filter: verified, active, complete, not suspended, not me, no block either way. */
function eligibleWhere(me: string) {
  return and(
    ne(rp.userId, me),
    eq(rp.active, true),
    eq(rp.ageVerification, "verified"),
    sql`cardinality(${rp.connectionTypes}) > 0`,
    sql`not exists (select 1 from user_profiles up where up.user_id = ${rp.userId} and up.suspended_at is not null)`,
    notBlockedSql(me),
  );
}

export async function discover(viewer: RoomRow, limit = 10): Promise<RoomCard[]> {
  const db = await getDb();
  const me = viewer.userId;
  const rows = await db
    .select()
    .from(rp)
    .where(
      and(
        eligibleWhere(me),
        arrayOverlaps(rp.connectionTypes, viewer.connectionTypes),
        // Already acted on (like or pass) → never shown again.
        sql`not exists (select 1 from room_likes l where l.from_user_id = ${me} and l.to_user_id = ${rp.userId})`,
        sql`not exists (select 1 from room_matches m
             where (m.user_a = ${me} and m.user_b = ${rp.userId}) or (m.user_b = ${me} and m.user_a = ${rp.userId}))`,
      ),
    )
    .orderBy(desc(rp.updatedAt))
    .limit(300);
  const eligible = rows.filter(
    (r) => ageFromBirthDate(r.birthDate) >= MIN_AGE && sharedConnectionTypes(viewer, r).length > 0,
  );
  const cards = await buildCards(viewer, eligible);
  cards.sort((a, b) => b.compatibility.score - a.compatibility.score);
  return cards.slice(0, limit);
}

/** Can `viewer` see/act on `targetId` in The Room right now? Returns the target row. */
export async function eligibleTarget(viewer: RoomRow, targetId: string) {
  if (targetId === viewer.userId) throw new ApiError("invalid_request", "That’s you.");
  const db = await getDb();
  const [row] = await db
    .select()
    .from(rp)
    .where(and(eq(rp.userId, targetId), eligibleWhere(viewer.userId)))
    .limit(1);
  if (!row || ageFromBirthDate(row.birthDate) < MIN_AGE || !sharedConnectionTypes(viewer, row).length) {
    throw new ApiError("not_found", "This person isn’t available in The Room.");
  }
  return row;
}

/* ─────────────────────────── Likes, requests, matches ─────────────────────────── */

export function pairKey(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

/**
 * Like or pass. A match is created ONLY when both people have liked each other.
 * Returns { matched, conversationId }.
 */
export async function act(viewer: RoomRow, targetId: string, kind: "like" | "pass", note: string | null) {
  const target = await eligibleTarget(viewer, targetId);
  const db = await getDb();
  const L = schema.roomLikes;
  const existing = await db.query.roomLikes.findFirst({
    where: and(eq(L.fromUserId, viewer.userId), eq(L.toUserId, target.userId)),
  });
  if (existing?.kind === "like") {
    // Likes are final (withdraw via requests); re-liking is a no-op.
    return { matched: false, conversationId: null as string | null, already: true };
  }
  if (existing) {
    await db
      .update(L)
      .set({ kind, note: kind === "like" ? note : null, createdAt: new Date() })
      .where(and(eq(L.fromUserId, viewer.userId), eq(L.toUserId, target.userId)));
  } else {
    await db.insert(L).values({ fromUserId: viewer.userId, toUserId: target.userId, kind, note: kind === "like" ? note : null });
  }
  if (kind === "pass") return { matched: false, conversationId: null, already: false };

  const reverse = await db.query.roomLikes.findFirst({
    where: and(eq(L.fromUserId, target.userId), eq(L.toUserId, viewer.userId), eq(L.kind, "like")),
  });
  if (!reverse) {
    // One notification per liker (no spam on repeated actions).
    const dupe = await db.query.notifications.findFirst({
      where: and(
        eq(schema.notifications.userId, target.userId),
        eq(schema.notifications.kind, "room_like"),
        eq(schema.notifications.actorId, viewer.userId),
      ),
    });
    if (!dupe) await notify(target.userId, "room_like", { actorId: viewer.userId, data: { withNote: Boolean(note) } });
    return { matched: false, conversationId: null, already: false };
  }

  // Mutual consent → match + conversation.
  const [ua, ub] = pairKey(viewer.userId, target.userId);
  const compat = await compatibilityBetween(viewer, target);
  const result = await db.transaction(async (tx) => {
    const [m] = await tx
      .insert(schema.roomMatches)
      .values({ userA: ua, userB: ub, compatibility: compat.score })
      .onConflictDoNothing()
      .returning();
    if (!m) return null;
    const [c] = await tx.insert(schema.conversations).values({ matchId: m.id }).returning();
    return { matchId: m.id, conversationId: c.id };
  });
  if (!result) {
    const m = await db.query.roomMatches.findFirst({
      where: and(eq(schema.roomMatches.userA, ua), eq(schema.roomMatches.userB, ub)),
    });
    const c = m ? await db.query.conversations.findFirst({ where: eq(schema.conversations.matchId, m.id) }) : null;
    return { matched: Boolean(m && !m.unmatchedAt), conversationId: c?.id ?? null, already: true };
  }
  // The pending "wants to connect" notification is now answered.
  await db
    .update(schema.notifications)
    .set({ readAt: new Date() })
    .where(
      and(
        eq(schema.notifications.userId, viewer.userId),
        eq(schema.notifications.kind, "room_like"),
        eq(schema.notifications.actorId, target.userId),
      ),
    );
  await notify(target.userId, "room_match", { actorId: viewer.userId, entityId: result.conversationId });
  await notify(viewer.userId, "room_match", { actorId: target.userId, entityId: result.conversationId });
  return { matched: true, conversationId: result.conversationId, already: false };
}

/** Undo a pass (only passes can be undone; likes are withdrawn from the Requests page). */
export async function undoPass(viewerId: string, targetId: string) {
  const db = await getDb();
  const L = schema.roomLikes;
  await db
    .delete(L)
    .where(and(eq(L.fromUserId, viewerId), eq(L.toUserId, targetId), eq(L.kind, "pass")));
}

/** Withdraw a pending like (not possible once matched). */
export async function withdrawLike(viewerId: string, targetId: string) {
  const db = await getDb();
  const [ua, ub] = pairKey(viewerId, targetId);
  const m = await db.query.roomMatches.findFirst({
    where: and(eq(schema.roomMatches.userA, ua), eq(schema.roomMatches.userB, ub)),
  });
  if (m) throw new ApiError("conflict", "You’re already matched — unmatch instead.");
  const L = schema.roomLikes;
  await db.delete(L).where(and(eq(L.fromUserId, viewerId), eq(L.toUserId, targetId), eq(L.kind, "like")));
  await db
    .delete(schema.notifications)
    .where(
      and(
        eq(schema.notifications.userId, targetId),
        eq(schema.notifications.kind, "room_like"),
        eq(schema.notifications.actorId, viewerId),
      ),
    );
}

export async function requests(viewer: RoomRow) {
  const db = await getDb();
  const L = schema.roomLikes;
  const me = viewer.userId;

  // Received: they liked me, I haven't responded, they're still eligible.
  const received = await db
    .select({ like: L, row: rp })
    .from(L)
    .innerJoin(rp, eq(rp.userId, L.fromUserId))
    .where(
      and(
        eq(L.toUserId, me),
        eq(L.kind, "like"),
        eligibleWhere(me),
        sql`not exists (select 1 from room_likes mine where mine.from_user_id = ${me} and mine.to_user_id = ${L.fromUserId})`,
      ),
    )
    .orderBy(desc(L.createdAt))
    .limit(100);
  const recvRows = received.filter((x) => sharedConnectionTypes(viewer, x.row).length > 0);
  const cards = await buildCards(viewer, recvRows.map((x) => x.row));

  // Sent: I liked them, no response yet (they may have passed — we never reveal passes).
  const sent = await db
    .select({ like: L, row: rp })
    .from(L)
    .innerJoin(rp, eq(rp.userId, L.toUserId))
    .where(
      and(
        eq(L.fromUserId, me),
        eq(L.kind, "like"),
        sql`not exists (select 1 from room_matches m where (m.user_a = ${me} and m.user_b = ${L.toUserId}) or (m.user_b = ${me} and m.user_a = ${L.toUserId}))`,
        sql`not exists (select 1 from user_blocks bl where (bl.blocker_id = ${me} and bl.blocked_id = ${L.toUserId}) or (bl.blocker_id = ${L.toUserId} and bl.blocked_id = ${me}))`,
      ),
    )
    .orderBy(desc(L.createdAt))
    .limit(100);

  return {
    received: recvRows.map((x, i) => ({ card: cards[i], note: x.like.note, createdAt: x.like.createdAt.toISOString() })),
    sent: sent.map((x) => ({
      userId: x.row.userId,
      displayName: x.row.displayName,
      photoUrl: photoUrlFor(x.row),
      note: x.like.note,
      createdAt: x.like.createdAt.toISOString(),
    })),
  };
}

export async function unmatch(viewerId: string, matchId: string) {
  const db = await getDb();
  const M = schema.roomMatches;
  const m = await db.query.roomMatches.findFirst({
    where: and(eq(M.id, matchId), or(eq(M.userA, viewerId), eq(M.userB, viewerId))),
  });
  if (!m) throw new ApiError("not_found", "Match not found.");
  if (!m.unmatchedAt) {
    await db.update(M).set({ unmatchedAt: new Date(), unmatchedBy: viewerId }).where(eq(M.id, m.id));
  }
  // Clear message notifications for the closed conversation.
  const c = await db.query.conversations.findFirst({ where: eq(schema.conversations.matchId, m.id) });
  if (c) {
    await db
      .delete(schema.notifications)
      .where(and(eq(schema.notifications.entityId, c.id), inArray(schema.notifications.kind, ["room_message", "room_match"])));
  }
}

/* ─────────────────────────── Profile writes & deletion ─────────────────────────── */

export type ProfileInput = {
  displayName: string;
  photoMediaId: string | null;
  intro: string;
  interests: string[];
  hobbies: string[];
  connectionTypes: ConnectionType[];
  gender: Gender | null;
  interestedIn: Gender[];
  city: string | null;
  favoriteBookmarkIds: string[];
};

export async function saveProfile(userId: string, input: ProfileInput) {
  const row = await requireMember(userId);
  const db = await getDb();

  if (input.photoMediaId) {
    const m = await db.query.media.findFirst({
      where: and(eq(schema.media.id, input.photoMediaId), eq(schema.media.ownerId, userId)),
      columns: { id: true, kind: true },
    });
    if (!m || m.kind !== "room_photo") throw new ApiError("invalid_request", "Upload a Room photo first.");
  }

  // Favorites must be the user's own PUBLIC saves.
  let favorites: string[] = [];
  if (input.favoriteBookmarkIds.length) {
    const b = schema.reelBookmarks;
    const ok = await db
      .select({ id: b.id })
      .from(b)
      .where(and(inArray(b.id, input.favoriteBookmarkIds), eq(b.ownerId, userId), bookmarkPublic(b.id, b.hidden)));
    const okIds = new Set(ok.map((x) => x.id));
    favorites = input.favoriteBookmarkIds.filter((id) => okIds.has(id));
    if (favorites.length !== input.favoriteBookmarkIds.length) {
      throw new ApiError("invalid_request", "Room favorites must be saves that are in one of your public collections.");
    }
  }

  const oldPhoto = row.photoMediaId;
  await db
    .update(rp)
    .set({
      displayName: input.displayName,
      photoMediaId: input.photoMediaId,
      intro: input.intro,
      interests: input.interests,
      hobbies: input.hobbies,
      connectionTypes: input.connectionTypes,
      gender: input.gender,
      interestedIn: input.interestedIn,
      city: input.city,
      favoriteBookmarkIds: favorites,
    })
    .where(eq(rp.userId, userId));
  if (oldPhoto && oldPhoto !== input.photoMediaId) await deleteMedia(userId, oldPhoto);
}

export async function setActive(userId: string, active: boolean) {
  await requireMember(userId);
  const db = await getDb();
  await db.update(rp).set({ active }).where(eq(rp.userId, userId));
}

/**
 * Delete ALL Room data for a user: Room profile, likes both ways, matches
 * (conversations + messages cascade), Room photos, Room notifications.
 */
export async function deleteRoomData(userId: string) {
  const db = await getDb();
  const N = schema.notifications;
  const roomKinds = ["room_like", "room_match", "room_message"];
  await db.transaction(async (tx) => {
    await tx
      .delete(schema.roomMatches)
      .where(or(eq(schema.roomMatches.userA, userId), eq(schema.roomMatches.userB, userId)));
    await tx
      .delete(schema.roomLikes)
      .where(or(eq(schema.roomLikes.fromUserId, userId), eq(schema.roomLikes.toUserId, userId)));
    await tx.delete(N).where(and(inArray(N.kind, roomKinds), or(eq(N.userId, userId), eq(N.actorId, userId))));
    await tx.delete(rp).where(eq(rp.userId, userId));
    await tx.delete(schema.media).where(and(eq(schema.media.ownerId, userId), eq(schema.media.kind, "room_photo")));
  });
}
