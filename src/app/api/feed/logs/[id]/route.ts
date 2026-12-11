import { requireUser } from "@/server/auth";
import { handle } from "@/server/http";
import { deleteLog } from "@/server/social/feed";

export async function DELETE(_req: Request, ctx: RouteContext<"/api/feed/logs/[id]">) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await ctx.params;
    await deleteLog(user.id, id);
    return Response.json({ ok: true });
  });
}
