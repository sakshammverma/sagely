import "server-only";
import { sql, type SQL, type AnyColumn } from "drizzle-orm";

/**
 * ─────────────────────────────────────────────────────────────────────────
 *  THE PRIVACY GATE
 *
 *  Every query that can return another user's data MUST compose these
 *  conditions. They are SQL-level so private rows are never even loaded.
 *
 *  Rules
 *  1. A user is publicly visible iff: profile exists, not suspended, profile
 *     not private, and no block exists in either direction with the viewer.
 *     (Owners always see themselves.)
 *  2. A user is discoverable (Explore/search/suggestions) iff visible AND
 *     discoverable = true.
 *  3. A collection is public iff visibility = 'public' (unlisted only via its
 *     share token, never listed or searched).
 *  4. A bookmark is public iff hidden = false AND it is in ≥1 public
 *     collection of its owner.
 *  5. A recap is public iff visibility = 'public' AND the owner allows
 *     public recaps; hidden bookmarks are filtered from its data.
 *  6. Room data is never exposed by any public query.
 * ─────────────────────────────────────────────────────────────────────────
 */

type Col = AnyColumn | SQL;

/** Rule 1 */
export function ownerVisible(ownerId: Col, viewerId: string | null): SQL {
  const self = viewerId ? sql` or p.user_id = ${viewerId}` : sql``;
  const notBlocked = viewerId
    ? sql` and not exists (
        select 1 from user_blocks b
        where (b.blocker_id = ${ownerId} and b.blocked_id = ${viewerId})
           or (b.blocker_id = ${viewerId} and b.blocked_id = ${ownerId}))`
    : sql``;
  return sql`(exists (
      select 1 from user_profiles p
      join user_privacy_settings s on s.user_id = p.user_id
      where p.user_id = ${ownerId}
        and p.suspended_at is null
        and (s.profile_private = false${self})
    )${notBlocked})`;
}

/** Rule 2 */
export function ownerDiscoverable(ownerId: Col, viewerId: string | null): SQL {
  return sql`(${ownerVisible(ownerId, viewerId)} and exists (
      select 1 from user_privacy_settings s2 where s2.user_id = ${ownerId} and s2.discoverable = true))`;
}

/** Rule 3 */
export function collectionPublic(visibility: Col): SQL {
  return sql`(${visibility} = 'public')`;
}

/** Rule 4 */
export function bookmarkPublic(bookmarkId: Col, hidden: Col): SQL {
  return sql`(${hidden} = false and exists (
      select 1 from collection_items ci
      join collections c on c.id = ci.collection_id
      where ci.bookmark_id = ${bookmarkId} and c.visibility = 'public'))`;
}

/** Rule 5 (owner part; hidden-bookmark filtering happens when rendering data) */
export function recapPublic(visibility: Col, ownerId: Col): SQL {
  return sql`(${visibility} = 'public' and exists (
      select 1 from user_privacy_settings s3 where s3.user_id = ${ownerId} and s3.recaps_public = true))`;
}

/** Ids of users with a block in either direction (for in-memory filtering of small lists). */
export function blockedEitherWay(viewerId: string): SQL {
  return sql`(select blocked_id from user_blocks where blocker_id = ${viewerId}
              union select blocker_id from user_blocks where blocked_id = ${viewerId})`;
}
