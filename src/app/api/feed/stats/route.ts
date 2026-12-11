import { connection } from "next/server";
import { requireUser } from "@/server/auth";
import { ApiError, handle } from "@/server/http";
import { LocalDateSchema } from "@/server/social/bookmarks";
import { feedStats } from "@/server/social/feed";

/** Streaks, heatmap counts and category mix — computed from the user's real rows. */
export async function GET(req: Request) {
  await connection();
  return handle(async () => {
    const user = await requireUser();
    const today = LocalDateSchema.safeParse(new URL(req.url).searchParams.get("today"));
    if (!today.success) throw new ApiError("invalid_request", "Pass today as YYYY-MM-DD (your local date).");
    return Response.json({ ok: true, stats: await feedStats(user.id, today.data) });
  });
}
