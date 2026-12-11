import { connection } from "next/server";
import { z } from "zod/v4";
import { requireUser } from "@/server/auth";
import { handle, readJson } from "@/server/http";
import { CategorySchema, TagsSchema, deleteBookmark, getOwnedBookmark, hydrate, updateBookmark } from "@/server/social/bookmarks";

export async function GET(_req: Request, ctx: RouteContext<"/api/bookmarks/[id]">) {
  await connection();
  return handle(async () => {
    const user = await requireUser();
    const { id } = await ctx.params;
    const [bookmark] = await hydrate([await getOwnedBookmark(user.id, id)]);
    return Response.json({ ok: true, bookmark });
  });
}

const Patch = z.object({
  customTitle: z.string().max(140).nullish(),
  note: z.string().max(1000).optional(),
  category: CategorySchema.nullable().optional(),
  tags: TagsSchema.optional(),
  hidden: z.boolean().optional(),
  collectionIds: z.array(z.string().max(64)).max(50).optional(),
});

export async function PATCH(req: Request, ctx: RouteContext<"/api/bookmarks/[id]">) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await ctx.params;
    const body = await readJson(req, Patch);
    const bookmark = await updateBookmark(user.id, id, body);
    return Response.json({ ok: true, bookmark });
  });
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/bookmarks/[id]">) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await ctx.params;
    await deleteBookmark(user.id, id);
    return Response.json({ ok: true });
  });
}
