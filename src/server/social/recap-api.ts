import "server-only";
import { eq } from "drizzle-orm";
import { getDb, schema } from "../db";
import { availableCards } from "./recap-cards";
import { buildView, canRefresh, managedItems, type RecapView } from "./recap";

type Row = typeof schema.weeklyFeedRecaps.$inferSelect;
type Identity = { username: string; displayName: string; avatarMediaId: string | null } | null;

export type OwnerRecapPayload = Awaited<ReturnType<typeof ownerPayload>>;

/** Everything the owner's recap studio needs in one response. */
export async function ownerPayload(row: Row, identity: Identity) {
  const db = await getDb();
  const [recap, publicView, items, privacy] = await Promise.all([
    buildView(row, "owner", identity),
    buildView(row, "public", identity),
    managedItems(row),
    db.query.userPrivacySettings.findFirst({ where: eq(schema.userPrivacySettings.userId, row.ownerId) }),
  ]);
  return {
    recap: withAvatarUrl(recap),
    cards: availableCards(recap),
    publicCards: availableCards(publicView),
    publicItemCount: publicView.items.length,
    items,
    canRefresh: canRefresh(row),
    privacy: { profilePrivate: privacy?.profilePrivate ?? false, recapsPublic: privacy?.recapsPublic ?? true },
  };
}

export async function identityFor(ownerId: string): Promise<Identity> {
  const db = await getDb();
  const p = await db.query.userProfiles.findFirst({ where: eq(schema.userProfiles.userId, ownerId) });
  return p ? { username: p.username, displayName: p.displayName, avatarMediaId: p.avatarMediaId } : null;
}

/** Client-facing view: media id → URL. */
export function withAvatarUrl(v: RecapView) {
  return {
    ...v,
    identity: v.identity
      ? { username: v.identity.username, displayName: v.identity.displayName, avatarUrl: v.identity.avatarMediaId ? `/api/media/${v.identity.avatarMediaId}` : null }
      : null,
  };
}
export type ClientRecapView = ReturnType<typeof withAvatarUrl>;
