import { connection } from "next/server";
import { eq } from "drizzle-orm";
import { requireUser } from "@/server/auth";
import { getDb, schema } from "@/server/db";
import { handle } from "@/server/http";
import { getAgeVerificationMode } from "@/server/room/age";
import { getRoomRow, ownPublicSaves, roomStatus, toOwnProfile } from "@/server/room/room";
import type { RoomState } from "@/components/room/types";

/** The caller's own Room state (never another user's). */
export async function GET() {
  await connection();
  return handle(async () => {
    const user = await requireUser();
    const row = await getRoomRow(user.id);
    const status = roomStatus(row);
    const db = await getDb();
    const prof = await db.query.userProfiles.findFirst({
      where: eq(schema.userProfiles.userId, user.id),
      columns: { displayName: true, suspendedAt: true },
    });
    const state: RoomState = {
      mode: getAgeVerificationMode(),
      status,
      profile: row ? toOwnProfile(row) : null,
      publicSaves: status === "needs_profile" || status === "ready" ? await ownPublicSaves(user.id) : [],
      suggestedName: prof?.displayName ?? user.name,
    };
    return Response.json({ ok: true, ...state, suspended: Boolean(prof?.suspendedAt) });
  });
}
