import { connection } from "next/server";
import { sql } from "drizzle-orm";
import { requireUser } from "@/server/auth";
import { getDb, rowsOf } from "@/server/db";
import { handle } from "@/server/http";

/**
 * Accounts I've blocked. A block made in The Room shows the Room display name
 * only; a block made from a public profile shows the public identity only when
 * that profile is public, otherwise "Private account". The two identities are
 * never shown together, so a Room member can't be linked to a public profile.
 */
export async function GET() {
  await connection();
  return handle(async () => {
    const user = await requireUser();
    const db = await getDb();
    const rows = rowsOf<{
      user_id: string;
      created_at: unknown;
      username: string | null;
      display_name: string | null;
      is_public: boolean | null;
      source: string;
      room_name: string | null;
    }>(
      await db.execute(sql`
        select ub.blocked_id as user_id, ub.created_at, ub.source, prof.username, prof.display_name,
          (priv.profile_private = false and prof.suspended_at is null) as is_public,
          rp.display_name as room_name
        from user_blocks ub
        left join room_profiles rp on rp.user_id = ub.blocked_id
        left join user_profiles prof on prof.user_id = ub.blocked_id
        left join user_privacy_settings priv on priv.user_id = ub.blocked_id
        where ub.blocker_id = ${user.id}
        order by ub.created_at desc`),
    );
    return Response.json({
      ok: true,
      blocks: rows.map((r) => {
        const room = r.source === "room";
        return {
          userId: r.user_id,
          blockedAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
          source: room ? "room" : "profile",
          username: !room && r.is_public ? r.username : null,
          displayName: room
            ? `${r.room_name ?? "Former Room member"} · The Room`
            : r.is_public
              ? r.display_name
              : "Private account",
        };
      }),
    });
  });
}
