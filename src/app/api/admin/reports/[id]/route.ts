import { z } from "zod/v4";
import { getSessionUser } from "@/server/auth";
import { handle, readJson } from "@/server/http";
import { requireAdmin, resolveReport } from "@/server/room/moderation";

const Body = z.object({ action: z.enum(["dismiss", "suspend"]) });

export async function POST(req: Request, ctx: RouteContext<"/api/admin/reports/[id]">) {
  return handle(async () => {
    const user = await getSessionUser();
    requireAdmin(user);
    const { id } = await ctx.params;
    const { action } = await readJson(req, Body);
    await resolveReport(id, action, user!.id);
    return Response.json({ ok: true });
  });
}
