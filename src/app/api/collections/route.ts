import { connection } from "next/server";
import { z } from "zod/v4";
import { requireUser } from "@/server/auth";
import { handle, readJson } from "@/server/http";
import { limit } from "@/server/rate-limit";
import { CategorySchema } from "@/server/social/bookmarks";
import { COVER_STYLES, createCollection, listCollections } from "@/server/social/collections";

export async function GET() {
  await connection();
  return handle(async () => {
    const user = await requireUser();
    return Response.json({ ok: true, collections: await listCollections(user.id) });
  });
}

const Create = z.object({
  name: z.string().trim().min(1).max(60),
  description: z.string().max(280).optional(),
  visibility: z.enum(["public", "private", "unlisted"]).optional(),
  defaultCategory: CategorySchema.nullish(),
  coverStyle: z.enum(COVER_STYLES as ["forest", "cream", "sage", "ink"]).optional(),
});

export async function POST(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    const body = await readJson(req, Create);
    await limit(`collection-create:${user.id}`, 60, 3600);
    const collection = await createCollection(user.id, body);
    return Response.json({ ok: true, collection }, { status: 201 });
  });
}
