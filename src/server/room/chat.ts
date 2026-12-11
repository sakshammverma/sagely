import "server-only";
import { and, asc, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { categoryMeta } from "@/lib/feed-categories";
import { getDb, rowsOf, schema } from "../db";
import { ApiError } from "../http";
import { mediaUrl } from "../media";
import { toReelDTO } from "../social/dto";
import { isBlockedEitherWay, notify } from "../social/safety";
import { bookmarkPublic, collectionPublic, ownerVisible } from "../social/visibility";
import { ageFromBirthDate } from "./age";
import { sharedPublicCategories } from "./compatibility";
import { compatibilityBetween, publicCategoryCounts, requireMember, type RoomRow } from "./room";
import type { AttachmentView, ChatMessage, ConversationView, MatchSummary, Shareables } from "@/components/room/types";

const M = schema.roomMatches;
const C = schema.conversations;
const Msg = schema.conversationMessages;

export type Attachment = { type: "collection" | "reel"; id: string };

/** Load a conversation the viewer participates in. `open` = still matched and no block. */
export async function loadConversation(viewerId: string, conversationId: string) {
  const db = await getDb();
  const [row] = await db
    .select({ c: C, m: M })
    .from(C)
    .innerJoin(M, eq(M.id, C.matchId))
    .where(and(eq(C.id, conversationId), or(eq(M.userA, viewerId), eq(M.userB, viewerId))))
    .limit(1);
  if (!row) throw new ApiError("not_found", "Conversation not found.");
  const otherId = row.m.userA === viewerId ? row.m.userB : row.m.userA;
  const blocked = await isBlockedEitherWay(viewerId, otherId);
  const other = await db.query.roomProfiles.findFirst({ where: eq(schema.roomProfiles.userId, otherId) });
  const suspended = await db.query.userProfiles.findFirst({
    where: eq(schema.userProfiles.userId, otherId),
    columns: { suspendedAt: true },
  });
  const open = !row.m.unmatchedAt && !blocked && Boolean(other) && !suspended?.suspendedAt;
  return { conversation: row.c, match: row.m, otherId, other: other ?? null, open, blocked };
}

/** Conversation list (open matches only), newest activity first. */
export async function listConversations(viewer: RoomRow): Promise<MatchSummary[]> {
  const db = await getDb();
  const me = viewer.userId;
  const res = await db.execute(sql`
    select m.id as match_id, c.id as conversation_id, m.compatibility, m.created_at as matched_at,
      case when m.user_a = ${me} then m.user_b else m.user_a end as other_id,
      rp.display_name, rp.photo_media_id, rp.active,
      lm.body as last_body, lm.sender_id as last_sender, lm.created_at as last_at, (lm.attachment is not null) as last_att,
      (select count(*)::int from conversation_messages u
        where u.conversation_id = c.id and u.sender_id <> ${me} and u.read_at is null) as unread
    from room_matches m
    join conversations c on c.match_id = m.id
    join room_profiles rp on rp.user_id = case when m.user_a = ${me} then m.user_b else m.user_a end
    left join lateral (
      select body, sender_id, created_at, attachment from conversation_messages x
      where x.conversation_id = c.id order by x.created_at desc limit 1
    ) lm on true
    where (m.user_a = ${me} or m.user_b = ${me})
      and m.unmatched_at is null
      and not exists (select 1 from user_blocks bl
        where (bl.blocker_id = ${me} and bl.blocked_id = rp.user_id) or (bl.blocker_id = rp.user_id and bl.blocked_id = ${me}))
      and not exists (select 1 from user_profiles up where up.user_id = rp.user_id and up.suspended_at is not null)
    order by coalesce(c.last_message_at, m.created_at) desc
    limit 200`);
  return rowsOf<{
    match_id: string;
    conversation_id: string;
    compatibility: number | null;
    matched_at: string | Date;
    other_id: string;
    display_name: string;
    photo_media_id: string | null;
    active: boolean;
    last_body: string | null;
    last_sender: string | null;
    last_at: string | Date | null;
    last_att: boolean | null;
    unread: number;
  }>(res).map((r) => ({
    matchId: r.match_id,
    conversationId: r.conversation_id,
    userId: r.other_id,
    displayName: r.display_name,
    photoUrl: r.active ? mediaUrl(r.photo_media_id) : null,
    compatibility: r.compatibility,
    matchedAt: iso(r.matched_at),
    lastMessage: r.last_at
      ? { body: r.last_body ?? "", fromMe: r.last_sender === me, createdAt: iso(r.last_at), hasAttachment: Boolean(r.last_att) }
      : null,
    unread: Number(r.unread ?? 0),
  }));
}

function iso(v: string | Date) {
  return (v instanceof Date ? v : new Date(v)).toISOString();
}

/** Deterministic conversation starters from what both people chose to share. */
export async function startersFor(me: RoomRow, other: RoomRow): Promise<string[]> {
  const out: string[] = [];
  const sharedInterests = me.interests.filter((i) => other.interests.includes(i));
  const cats = await publicCategoryCounts([me.userId, other.userId]);
  const savedBoth = sharedPublicCategories(cats.get(me.userId) ?? new Map(), cats.get(other.userId) ?? new Map()).top;
  const topCat = savedBoth[0] ?? sharedInterests[0];
  if (topCat) {
    const label = categoryMeta(topCat)?.label ?? topCat;
    out.push(`We both save ${label} reels — what’s the best one you’ve seen lately?`);
  }
  const hobby = other.hobbies.find((h) => me.hobbies.some((x) => x.toLowerCase() === h.toLowerCase())) ?? other.hobbies[0];
  if (hobby) out.push(`${capitalize(hobby)} — how did you get into it?`);
  if (other.favoriteBookmarkIds.length) out.push("What made you pick the saves on your Room card?");
  if (other.city && me.city && other.city.trim().toLowerCase() === me.city.trim().toLowerCase()) {
    out.push(`Any underrated spots in ${other.city.trim()} you’d recommend?`);
  }
  out.push("What’s something you saved this week that made you laugh?");
  return [...new Set(out)].slice(0, 3);
}
function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export async function conversationView(viewerId: string, conversationId: string): Promise<ConversationView> {
  const me = await requireMember(viewerId);
  const conv = await loadConversation(viewerId, conversationId);
  const other = conv.other;
  return {
    id: conv.conversation.id,
    matchId: conv.match.id,
    open: conv.open,
    // Closed conversations keep only a name — no photo, age or city.
    other: {
      userId: conv.otherId,
      displayName: other?.displayName ?? "Former member",
      photoUrl: conv.open && other?.active ? mediaUrl(other.photoMediaId) : null,
      age: conv.open && other ? ageFromBirthDate(other.birthDate) : 0,
      city: conv.open ? (other?.city ?? null) : null,
    },
    compatibility: other && conv.open ? await compatibilityBetween(me, other) : { score: 0, reasons: [] },
    starters: other && conv.open ? await startersFor(me, other) : [],
  };
}

/** Messages after a cursor (ISO time). Marks the other person's messages read. */
export async function listMessages(viewerId: string, conversationId: string, after: Date | null) {
  await requireMember(viewerId);
  const conv = await loadConversation(viewerId, conversationId);
  const db = await getDb();
  if (!conv.open) return { open: false, messages: [] as ChatMessage[] };

  const rows = await db
    .select()
    .from(Msg)
    .where(
      and(
        eq(Msg.conversationId, conversationId),
        // Cursor is a JS (millisecond) timestamp; compare at the same precision so polls don't repeat rows.
        after ? sql`date_trunc('milliseconds', ${Msg.createdAt}) > ${after.toISOString()}::timestamptz` : undefined,
      ),
    )
    .orderBy(after ? asc(Msg.createdAt) : desc(Msg.createdAt))
    .limit(after ? 200 : 100);
  if (!after) rows.reverse();

  const unreadIds = rows.filter((r) => r.senderId !== viewerId && !r.readAt).map((r) => r.id);
  if (unreadIds.length) {
    const now = new Date();
    await db.update(Msg).set({ readAt: now }).where(inArray(Msg.id, unreadIds));
  }
  // Clear the (collapsed) message notification for this conversation.
  await db
    .update(schema.notifications)
    .set({ readAt: new Date() })
    .where(
      and(
        eq(schema.notifications.userId, viewerId),
        eq(schema.notifications.kind, "room_message"),
        eq(schema.notifications.entityId, conversationId),
        isNull(schema.notifications.readAt),
      ),
    );

  const attachments = await resolveAttachments(rows.map((r) => r.attachment as Attachment | null));
  return {
    open: true,
    messages: rows.map<ChatMessage>((r, i) => ({
      id: r.id,
      fromMe: r.senderId === viewerId,
      body: r.body,
      attachment: attachments[i],
      createdAt: r.createdAt.toISOString(),
      readAt: r.readAt ? r.readAt.toISOString() : unreadIds.includes(r.id) ? new Date().toISOString() : null,
    })),
  };
}

export async function sendMessage(viewerId: string, conversationId: string, body: string, attachment: Attachment | null) {
  await requireMember(viewerId);
  const conv = await loadConversation(viewerId, conversationId);
  if (!conv.open) throw new ApiError("forbidden", "This conversation is closed.");
  const text = body.trim();
  if (!text && !attachment) throw new ApiError("invalid_request", "Write a message first.");
  if (attachment) await assertShareable(viewerId, attachment);

  const db = await getDb();
  const [row] = await db
    .insert(Msg)
    .values({ conversationId, senderId: viewerId, body: text, attachment: attachment ?? null })
    .returning();
  await db.update(C).set({ lastMessageAt: row.createdAt }).where(eq(C.id, conversationId));

  // Collapse: at most one unread message notification per conversation.
  const pending = await db.query.notifications.findFirst({
    where: and(
      eq(schema.notifications.userId, conv.otherId),
      eq(schema.notifications.kind, "room_message"),
      eq(schema.notifications.entityId, conversationId),
      isNull(schema.notifications.readAt),
    ),
  });
  if (!pending) await notify(conv.otherId, "room_message", { actorId: viewerId, entityId: conversationId });

  const [att] = await resolveAttachments([attachment]);
  const msg: ChatMessage = {
    id: row.id,
    fromMe: true,
    body: row.body,
    attachment: att,
    createdAt: row.createdAt.toISOString(),
    readAt: null,
  };
  return msg;
}

/* ─────────────────────────── Attachments (public only) ─────────────────────────── */

async function assertShareable(userId: string, a: Attachment) {
  const db = await getDb();
  if (a.type === "reel") {
    const b = schema.reelBookmarks;
    const [ok] = await db
      .select({ id: b.id })
      .from(b)
      .where(and(eq(b.id, a.id), eq(b.ownerId, userId), bookmarkPublic(b.id, b.hidden)))
      .limit(1);
    if (!ok) throw new ApiError("invalid_request", "Only saves in your public collections can be shared.");
    return;
  }
  const col = schema.collections;
  const [ok] = await db
    .select({ id: col.id })
    .from(col)
    .where(and(eq(col.id, a.id), eq(col.ownerId, userId), collectionPublic(col.visibility), ownerVisible(col.ownerId, null)))
    .limit(1);
  if (!ok) {
    throw new ApiError("invalid_request", "Only public collections can be shared (and your profile must be public).");
  }
}

/** Resolve attachments at read time; anything no longer public renders as unavailable. */
async function resolveAttachments(list: (Attachment | null)[]): Promise<(AttachmentView | null)[]> {
  const db = await getDb();
  const reelIds = list.filter((a): a is Attachment => a?.type === "reel").map((a) => a.id);
  const colIds = list.filter((a): a is Attachment => a?.type === "collection").map((a) => a.id);

  const reels = new Map<string, AttachmentView>();
  if (reelIds.length) {
    const b = schema.reelBookmarks;
    const rows = await db
      .select({ b, r: schema.reels })
      .from(b)
      .innerJoin(schema.reels, eq(schema.reels.id, b.reelId))
      .where(and(inArray(b.id, reelIds), bookmarkPublic(b.id, b.hidden)));
    for (const x of rows) reels.set(x.b.id, { type: "reel", available: true, reel: toReelDTO(x.b, x.r) });
  }

  const cols = new Map<string, AttachmentView>();
  if (colIds.length) {
    const col = schema.collections;
    const rows = await db
      .select({
        c: col,
        username: schema.userProfiles.username,
        ownerName: schema.userProfiles.displayName,
        itemCount: sql<number>`(select count(*)::int from collection_items ci
          join reel_bookmarks rb on rb.id = ci.bookmark_id
          where ci.collection_id = ${col.id} and rb.hidden = false)`,
        cover: sql<string | null>`(select r.thumbnail_url from collection_items ci
          join reel_bookmarks rb on rb.id = ci.bookmark_id join reels r on r.id = rb.reel_id
          where ci.collection_id = ${col.id} and rb.hidden = false
          order by (rb.id = ${col.coverBookmarkId}) desc, ci.added_at desc limit 1)`,
      })
      .from(col)
      .innerJoin(schema.userProfiles, eq(schema.userProfiles.userId, col.ownerId))
      .where(and(inArray(col.id, colIds), collectionPublic(col.visibility), ownerVisible(col.ownerId, null)));
    for (const x of rows) {
      cols.set(x.c.id, {
        type: "collection",
        available: true,
        name: x.c.name,
        description: x.c.description,
        itemCount: Number(x.itemCount ?? 0),
        href: `/u/${x.username}/${x.c.slug}`,
        coverUrl: x.cover ?? null,
        ownerName: x.ownerName,
      });
    }
  }

  return list.map((a) => {
    if (!a) return null;
    const v = a.type === "reel" ? reels.get(a.id) : cols.get(a.id);
    return v ?? { type: a.type, available: false };
  });
}

/** What the viewer may attach: their own public collections + public saves. */
export async function shareables(userId: string): Promise<Shareables> {
  await requireMember(userId);
  const db = await getDb();
  const col = schema.collections;
  const collections = await db
    .select({
      id: col.id,
      name: col.name,
      itemCount: sql<number>`(select count(*)::int from collection_items ci
        join reel_bookmarks rb on rb.id = ci.bookmark_id where ci.collection_id = ${col.id} and rb.hidden = false)`,
    })
    .from(col)
    .where(and(eq(col.ownerId, userId), collectionPublic(col.visibility), ownerVisible(col.ownerId, null)))
    .orderBy(asc(col.position), desc(col.updatedAt))
    .limit(50);
  const b = schema.reelBookmarks;
  const reels = await db
    .select({ b, r: schema.reels })
    .from(b)
    .innerJoin(schema.reels, eq(schema.reels.id, b.reelId))
    .where(and(eq(b.ownerId, userId), bookmarkPublic(b.id, b.hidden)))
    .orderBy(desc(b.savedAt))
    .limit(60);
  return {
    collections: collections.map((c) => ({ ...c, itemCount: Number(c.itemCount ?? 0) })),
    reels: reels.map((x) => toReelDTO(x.b, x.r)),
  };
}

