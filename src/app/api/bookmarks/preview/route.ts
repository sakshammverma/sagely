import { connection } from "next/server";
import { requireUser } from "@/server/auth";
import { ApiError, handle } from "@/server/http";
import { limit } from "@/server/rate-limit";
import { previewReel } from "@/server/social/bookmarks";

/** Resolve a pasted link to its public metadata before saving. */
export async function GET(req: Request) {
  await connection();
  return handle(async () => {
    const user = await requireUser();
    const url = new URL(req.url).searchParams.get("url")?.trim();
    if (!url || url.length > 2048) throw new ApiError("invalid_url", "Paste the full Reel or video URL.");
    await limit(`bookmark-preview:${user.id}`, 240, 3600);
    const preview = await previewReel(user.id, url);
    return Response.json({ ok: true, preview });
  });
}
