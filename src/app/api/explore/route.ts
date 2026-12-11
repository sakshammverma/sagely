import { connection } from "next/server";
import { getSessionUser } from "@/server/auth";
import { handle } from "@/server/http";
import { limit } from "@/server/rate-limit";
import {
  categoryCounts,
  normalizeCategory,
  normalizeQuery,
  peopleToDiscover,
  recentPublicCollections,
  recentPublicReels,
  searchAll,
  trendingCollections,
  trendingReels,
} from "@/server/social/explore";
import { viewerKeyFor } from "@/server/social/trending";

/** Public Explore API (no login needed). Only public + discoverable content; trending from real activity only. */
export async function GET(req: Request) {
  await connection();
  return handle(async () => {
    const viewer = await getSessionUser().catch(() => null);
    const key = viewerKeyFor(viewer?.id ?? null, req.headers) ?? "anon";
    await limit(`explore:${key}`, 240, 600);
    const params = new URL(req.url).searchParams;
    const q = normalizeQuery(params.get("q"));
    const category = normalizeCategory(params.get("category"));
    const viewerId = viewer?.id ?? null;
    if (q.length >= 2) {
      return Response.json({ ok: true, query: q, results: await searchAll(q, viewerId) });
    }
    const [trending, trendingSaves, recentCollections, recentSaves, people, categories] = await Promise.all([
      trendingCollections(viewerId),
      trendingReels(viewerId),
      recentPublicCollections(viewerId),
      recentPublicReels(viewerId, category),
      peopleToDiscover(viewerId),
      categoryCounts(viewerId),
    ]);
    return Response.json({
      ok: true,
      category,
      trending: { collections: trending, saves: trendingSaves },
      recent: { collections: recentCollections, saves: recentSaves },
      people,
      categories,
    });
  });
}
