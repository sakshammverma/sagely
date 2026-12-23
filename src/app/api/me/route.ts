import { connection } from "next/server";
import { sql } from "drizzle-orm";
import { getSessionUser } from "@/server/auth";
import { getDb, rowsOf } from "@/server/db";
import { handle } from "@/server/http";
import { mediaUrl } from "@/server/media";

export type MeResponse = {
  user: { id: string; name: string; email: string; emailVerified: boolean } | null;
  profile: { username: string; displayName: string; avatarUrl: string | null } | null;
  unread: { notifications: number; messages: number };
};

/** Session summary for the app shell (account footer + unread badges). */
export async function GET() {
  await connection();
  return handle(async () => {
    const user = await getSessionUser();
    if (!user) {
      return Response.json({ ok: true, user: null, profile: null, unread: { notifications: 0, messages: 0 } });
    }
    const db = await getDb();
    const [row] = rowsOf<{
      username: string | null;
      display_name: string | null;
      avatar_media_id: string | null;
      notifications: number;
      messages: number;
    }>(
      await db.execute(sql`
        select p.username, p.display_name, p.avatar_media_id,
          (select count(*)::int from notifications n where n.user_id = ${user.id} and n.read_at is null) as notifications,
          (select count(*)::int from conversation_messages m
             join conversations c on c.id = m.conversation_id
             join room_matches rm on rm.id = c.match_id
            where (rm.user_a = ${user.id} or rm.user_b = ${user.id})
              and rm.unmatched_at is null
              and m.sender_id <> ${user.id} and m.read_at is null) as messages
        from (select 1) one
        left join user_profiles p on p.user_id = ${user.id}`),
    );
    return Response.json({
      ok: true,
      user,
      profile: row?.username
        ? { username: row.username, displayName: row.display_name ?? user.name, avatarUrl: mediaUrl(row.avatar_media_id) }
        : null,
      unread: { notifications: Number(row?.notifications ?? 0), messages: Number(row?.messages ?? 0) },
    });
  });
}
