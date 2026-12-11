import { connection } from "next/server";
import { requireUser } from "@/server/auth";
import { handle } from "@/server/http";
import { listConversations } from "@/server/room/chat";
import { requireMember } from "@/server/room/room";

export async function GET() {
  await connection();
  return handle(async () => {
    const user = await requireUser();
    const me = await requireMember(user.id);
    return Response.json({ ok: true, matches: await listConversations(me) });
  });
}
