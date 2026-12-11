import { z } from "zod/v4";
import { getSessionUser } from "@/server/auth";
import { handle, readJson } from "@/server/http";
import { requireAdmin, setSuspended } from "@/server/room/moderation";

const Body = z.object({ suspended: z.boolean() });

/** Suspend / unsuspend a user (moderators only). */
export async function POST(req: Request, ctx: RouteContext<"/api/admin/users/[id]">) {
  return handle(async () => {
    const user = await getSessionUser();
    requireAdmin(user);
    const { id } = await ctx.params;
    const { suspended } = await readJson(req, Body);
    await setSuspended(id, suspended);
    return Response.json({ ok: true, suspended });
  });
}
