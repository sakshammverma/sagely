import { connection } from "next/server";
import { z } from "zod/v4";
import { requireUser } from "@/server/auth";
import { ApiError, handle, readJson } from "@/server/http";
import { limit } from "@/server/rate-limit";
import { LocalDateSchema, getOwnedBookmark, hydrate, logBookmark, saveBookmark } from "@/server/social/bookmarks";
import { listLogs } from "@/server/social/feed";

const Range = z.object({ from: LocalDateSchema, to: LocalDateSchema });

/** Daily Feed Log entries between two local dates (inclusive). */
export async function GET(req: Request) {
  await connection();
  return handle(async () => {
    const user = await requireUser();
    const sp = new URL(req.url).searchParams;
    const parsed = Range.safeParse({ from: sp.get("from"), to: sp.get("to") });
    if (!parsed.success) throw new ApiError("invalid_request", "Pass from and to as YYYY-MM-DD.");
    return Response.json({ ok: true, logs: await listLogs(user.id, parsed.data.from, parsed.data.to) });
  });
}

const Body = z
  .object({
    bookmarkId: z.string().max(64).optional(),
    url: z.string().trim().max(2048).optional(),
    localDate: LocalDateSchema,
    reaction: z.string().max(280).optional(),
  })
  .refine((b) => Boolean(b.bookmarkId) !== Boolean(b.url), "Pass either bookmarkId or url");

/** Log something that caught your attention today (an existing save, or a new link). */
export async function POST(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    const body = await readJson(req, Body);
    await limit(`feed-log:${user.id}`, 200, 3600);
    if (body.url) {
      const res = await saveBookmark(user.id, {
        url: body.url,
        log: { localDate: body.localDate, reaction: body.reaction },
      });
      return Response.json({ ok: true, logId: res.logId, bookmark: res.bookmark }, { status: 201 });
    }
    const row = await getOwnedBookmark(user.id, body.bookmarkId!);
    const logId = await logBookmark(user.id, row.b.id, body.localDate, body.reaction ?? "");
    const [bookmark] = await hydrate([row]);
    return Response.json({ ok: true, logId, bookmark }, { status: 201 });
  });
}
