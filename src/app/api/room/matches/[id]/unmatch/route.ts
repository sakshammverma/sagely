import { requireUser } from "@/server/auth";
import { handle } from "@/server/http";
import { requireMember, unmatch } from "@/server/room/room";

/** Unmatch: closes the conversation for both people. */
export async function POST(_req: Request, ctx: RouteContext<"/api/room/matches/[id]/unmatch">) {
  return handle(async () => {
    const user = await requireUser();
    await requireMember(user.id);
    const { id } = await ctx.params;
    await unmatch(user.id, id);
    return Response.json({ ok: true });
  });
}
