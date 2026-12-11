import { z } from "zod/v4";
import { requireUser } from "@/server/auth";
import { handle, readJson } from "@/server/http";
import { addItem, removeItem } from "@/server/social/collections";

const Body = z.object({ bookmarkId: z.string().min(1).max(64) });

export async function POST(req: Request, ctx: RouteContext<"/api/collections/[id]/items">) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await ctx.params;
    const { bookmarkId } = await readJson(req, Body);
    return Response.json({ ok: true, collection: await addItem(user.id, id, bookmarkId) });
  });
}

export async function DELETE(req: Request, ctx: RouteContext<"/api/collections/[id]/items">) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await ctx.params;
    const { bookmarkId } = await readJson(req, Body);
    return Response.json({ ok: true, collection: await removeItem(user.id, id, bookmarkId) });
  });
}
