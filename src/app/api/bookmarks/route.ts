import { connection } from "next/server";
import { z } from "zod/v4";
import { requireUser } from "@/server/auth";
import { handle, readJson } from "@/server/http";
import { limit } from "@/server/rate-limit";
import { CategorySchema, LocalDateSchema, TagsSchema, listBookmarks, saveBookmark } from "@/server/social/bookmarks";

const ListQuery = z.object({
  q: z.string().max(120).optional(),
  category: z.union([CategorySchema, z.literal("none")]).optional(),
  tag: z.string().max(40).optional(),
  collectionId: z.string().max(64).optional(),
  platform: z.enum(["youtube", "instagram"]).optional(),
  sort: z.enum(["newest", "oldest", "title", "creator"]).optional(),
  cursor: z.string().regex(/^\d+$/).optional(),
  limit: z.coerce.number().int().min(1).max(60).optional(),
});

/** The signed-in user's saves (owner view, includes hidden + private items). */
export async function GET(req: Request) {
  await connection();
  return handle(async () => {
    const user = await requireUser();
    const params = Object.fromEntries([...new URL(req.url).searchParams].filter(([, v]) => v !== ""));
    const parsed = ListQuery.safeParse(params);
    if (!parsed.success) return Response.json({ ok: false, error: { code: "invalid_request", message: "Invalid filters." } }, { status: 400 });
    const res = await listBookmarks(user.id, parsed.data);
    return Response.json({ ok: true, ...res });
  });
}

const SaveBody = z.object({
  url: z.string().trim().min(1).max(2048),
  customTitle: z.string().max(140).nullish(),
  note: z.string().max(1000).optional(),
  category: CategorySchema.nullish(),
  tags: TagsSchema.optional(),
  collectionIds: z.array(z.string().max(64)).max(20).optional(),
  log: z.object({ localDate: LocalDateSchema, reaction: z.string().max(280).optional() }).nullish(),
});

/** Save a reel link (metadata only — the video is never downloaded). */
export async function POST(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    const body = await readJson(req, SaveBody);
    await limit(`bookmark-save:${user.id}`, 120, 3600, "You’ve saved a lot this hour — take a breather and try again soon.");
    const res = await saveBookmark(user.id, body);
    return Response.json({ ok: true, ...res }, { status: res.existed ? 200 : 201 });
  });
}
