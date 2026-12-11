import { connection } from "next/server";
import { requireUser } from "@/server/auth";
import { handle } from "@/server/http";
import { limit } from "@/server/rate-limit";
import { discover, requireMember } from "@/server/room/room";

export async function GET(req: Request) {
  await connection();
  return handle(async () => {
    const user = await requireUser();
    const me = await requireMember(user.id, { needActive: true });
    await limit(`room-deck:${user.id}`, 120, 3600, "You’ve refreshed a lot — take a breather and try again soon.");
    const n = Math.min(20, Math.max(1, Number(new URL(req.url).searchParams.get("limit") ?? 10) || 10));
    const cards = await discover(me, n);
    return Response.json({ ok: true, cards });
  });
}
