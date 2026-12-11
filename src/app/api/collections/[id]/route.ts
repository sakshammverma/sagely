import { connection } from "next/server";
import { z } from "zod/v4";
import { requireUser } from "@/server/auth";
import { handle, readJson } from "@/server/http";
import { CategorySchema } from "@/server/social/bookmarks";
import { COVER_STYLES, deleteCollection, getCollection, updateCollection } from "@/server/social/collections";

/** Owner-only. Public reading happens through the privacy gate on public pages. */
export async function GET(_req: Request, ctx: RouteContext<"/api/collections/[id]">) {
  await connection();
  return handle(async () => {
    const user = await requireUser();
    const { id } = await ctx.params;
    return Response.json({ ok: true, collection: await getCollection(user.id, id) });
  });
}

const Patch = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  description: z.string().max(280).optional(),
  visibility: z.enum(["public", "private", "unlisted"]).optional(),
  defaultCategory: CategorySchema.nullable().optional(),
  coverStyle: z.enum(COVER_STYLES as ["forest", "cream", "sage", "ink"]).optional(),
  coverBookmarkId: z.string().max(64).nullable().optional(),
  rotateShareToken: z.boolean().optional(),
});

export async function PATCH(req: Request, ctx: RouteContext<"/api/collections/[id]">) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await ctx.params;
    const body = await readJson(req, Patch);
    return Response.json({ ok: true, collection: await updateCollection(user.id, id, body) });
  });
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/collections/[id]">) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await ctx.params;
    await deleteCollection(user.id, id);
    return Response.json({ ok: true });
  });
}
