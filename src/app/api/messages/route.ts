import { connection } from "next/server";
import { requireUser } from "@/server/auth";
import { handle } from "@/server/http";
import { listConversations } from "@/server/room/chat";
import { getRoomRow } from "@/server/room/room";

/** Conversations for the signed-in user (matches only). Non-members get an empty list. */
export async function GET() {
  await connection();
  return handle(async () => {
    const user = await requireUser();
    const me = await getRoomRow(user.id);
    if (!me || me.ageVerification !== "verified") return Response.json({ ok: true, member: false, conversations: [] });
    return Response.json({ ok: true, member: true, conversations: await listConversations(me) });
  });
}
