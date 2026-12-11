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
 *
 *  Internal subquery aliases are prefixed `vg_` so they can never capture an
 *  outer query's alias (e.g. passing sql`p.user_id` when the gate also used
 *  `p` would silently compare the inner table to itself). Don't use `vg_*`
 *  aliases in calling queries.
 * ─────────────────────────────────────────────────────────────────────────
 */

type Col = AnyColumn | SQL;

/** Rule 1 */
export function ownerVisible(ownerId: Col, viewerId: string | null): SQL {
  const self = viewerId ? sql` or vg_p.user_id = ${viewerId}` : sql``;
  const notBlocked = viewerId
    ? sql` and not exists (
        select 1 from user_blocks vg_b
        where (vg_b.blocker_id = ${ownerId} and vg_b.blocked_id = ${viewerId})
           or (vg_b.blocker_id = ${viewerId} and vg_b.blocked_id = ${ownerId}))`
    : sql``;
  return sql`(exists (
      select 1 from user_profiles vg_p
      join user_privacy_settings vg_s on vg_s.user_id = vg_p.user_id
      where vg_p.user_id = ${ownerId}
        and vg_p.suspended_at is null
        and (vg_s.profile_private = false${self})
    )${notBlocked})`;
}

/** Rule 2 */
export function ownerDiscoverable(ownerId: Col, viewerId: string | null): SQL {
  return sql`(${ownerVisible(ownerId, viewerId)} and exists (
      select 1 from user_privacy_settings vg_s2 where vg_s2.user_id = ${ownerId} and vg_s2.discoverable = true))`;
}

/** Rule 3 */
export function collectionPublic(visibility: Col): SQL {
  return sql`(${visibility} = 'public')`;
}

/** Rule 4 */
export function bookmarkPublic(bookmarkId: Col, hidden: Col): SQL {
  return sql`(${hidden} = false and exists (
      select 1 from collection_items vg_ci
      join collections vg_c on vg_c.id = vg_ci.collection_id
      where vg_ci.bookmark_id = ${bookmarkId} and vg_c.visibility = 'public'))`;
}

/** Rule 5 (owner part; hidden-bookmark filtering happens when rendering data) */
export function recapPublic(visibility: Col, ownerId: Col): SQL {
  return sql`(${visibility} = 'public' and exists (
      select 1 from user_privacy_settings vg_s3 where vg_s3.user_id = ${ownerId} and vg_s3.recaps_public = true))`;
}

/** Ids of users with a block in either direction (for in-memory filtering of small lists). */
export function blockedEitherWay(viewerId: string): SQL {
  return sql`(select blocked_id from user_blocks where blocker_id = ${viewerId}
              union select blocker_id from user_blocks where blocked_id = ${viewerId})`;
}
