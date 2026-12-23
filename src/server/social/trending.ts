import "server-only";
import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { clientIp } from "../client-ip";
import { getDb, rowsOf } from "../db";
import { ownerVisible, recapPublic } from "./visibility";

export type InteractionKind = "profile_view" | "collection_view" | "recap_view";

/**
 * Privacy-preserving viewer key used ONLY for de-duplicating views.
 * Signed-in: the user id. Anonymous: sha256(salt | UTC day | ip | user-agent) —
 * raw IPs/UAs are never stored, and the key rotates daily so it can't track people.
 * Returns null when anonymous counting isn't possible (no salt in production).
 */
export function viewerKeyFor(viewerId: string | null, headers: Headers): string | null {
  if (viewerId) return `u:${viewerId}`;
  const salt = process.env.ANALYTICS_SALT || (process.env.NODE_ENV !== "production" ? "dev-salt" : "");
  if (!salt) return null;
  const ip = clientIp(headers);
  const ua = headers.get("user-agent") ?? "";
  if (!ua) return null; // likely a bot / script — don't count
  if (/bot|crawler|spider|preview|curl|wget|headless/i.test(ua)) return null;
  const day = new Date().toISOString().slice(0, 10);
  return `a:${createHash("sha256").update(`${salt}|${day}|${ip}|${ua}`).digest("hex").slice(0, 32)}`;
}

/**
 * Record one de-duplicated view. Only counts views of content that is public
 * right now, never the owner viewing their own content. Silently ignores
 * anything that doesn't pass the gate (no existence oracle).
 */
export async function recordView(input: {
  kind: InteractionKind;
  targetUserId: string;
  collectionId?: string | null;
  recapId?: string | null;
  viewerId: string | null;
  headers: Headers;
}): Promise<boolean> {
  if (input.viewerId && input.viewerId === input.targetUserId) return false;
  const key = viewerKeyFor(input.viewerId, input.headers);
  if (!key) return false;
  const db = await getDb();

  // Gate: target must be visible, and the collection/recap must be public (or unlisted for collections is NOT counted).
  let gate = ownerVisible(sql`${input.targetUserId}`, input.viewerId);
  if (input.kind === "collection_view") {
    if (!input.collectionId) return false;
    gate = sql`${gate} and exists (select 1 from collections col where col.id = ${input.collectionId}
      and col.owner_id = ${input.targetUserId} and col.visibility = 'public')`;
  } else if (input.kind === "recap_view") {
    if (!input.recapId) return false;
    gate = sql`${gate} and exists (select 1 from weekly_feed_recaps rc where rc.id = ${input.recapId}
      and rc.owner_id = ${input.targetUserId} and ${recapPublic(sql`rc.visibility`, sql`rc.owner_id`)})`;
  }
  const [ok] = rowsOf<{ ok: boolean }>(await db.execute(sql`select ${gate} as ok`));
  if (!ok?.ok) return false;

  const day = new Date().toISOString().slice(0, 10);
  await db.execute(sql`
    insert into profile_interactions (id, kind, target_user_id, collection_id, recap_id, viewer_key, day)
    values (${crypto.randomUUID()}, ${input.kind}, ${input.targetUserId},
            ${input.kind === "collection_view" ? input.collectionId! : null},
            ${input.kind === "recap_view" ? input.recapId! : null}, ${key}, ${day})
    on conflict do nothing`);
  return true;
}
