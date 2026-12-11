import { connection } from "next/server";
import { requireUser } from "@/server/auth";
import { handle } from "@/server/http";
import { requireMember, requests } from "@/server/room/room";

export async function GET() {
  await connection();
  return handle(async () => {
    const user = await requireUser();
    const me = await requireMember(user.id);
    const data = await requests(me);
    return Response.json({ ok: true, ...data });
  });
}
