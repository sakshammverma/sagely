import "server-only";
import { eq } from "drizzle-orm";
import { describeSource, detectSource } from "@/lib/platforms";
import { getDb, schema } from "../db";
import { fetchMetadata } from "../extract/metadata";
import { ApiError } from "../http";

export type ReelRow = typeof schema.reels.$inferSelect;

/**
 * Resolve a pasted URL to a canonical reel row (metadata only — we never
 * download or rehost media). De-duplicated platform-wide.
 */
export async function resolveReel(url: string): Promise<ReelRow> {
  const source = detectSource(url);
  if (!source) throw new ApiError("invalid_url", "That doesn’t look like a link. Paste the full Reel or video URL.");
  if (source.platform === "tiktok") {
    throw new ApiError("unsupported_platform", "TikTok links aren’t supported yet — Instagram Reels and YouTube only for now.");
  }
  if (source.platform === "unknown") {
    throw new ApiError("unsupported_platform", "Only Instagram Reels/posts and YouTube videos or Shorts can be saved.");
  }
  if (!source.supported || !source.id) {
    throw new ApiError("invalid_url", `This ${describeSource(source)} link is missing its ID. Copy the link from the share menu.`);
  }

  const db = await getDb();
  const existing = await db.query.reels.findFirst({ where: eq(schema.reels.normalizedUrl, source.normalizedUrl) });
  // Refresh stale metadata (> 14 days) opportunistically.
  if (existing && existing.fetchedAt && Date.now() - existing.fetchedAt.getTime() < 14 * 864e5) return existing;

  const meta = await fetchMetadata(source); // throws not_found / private_or_restricted honestly

  const values = {
    platform: source.platform,
    kind: source.kind,
    platformId: source.id,
    normalizedUrl: source.normalizedUrl,
    title: meta.title,
    creatorName: meta.author,
    thumbnailUrl: meta.thumbnailUrl,
    metadataProvider: meta.provider,
    fetchedAt: meta.provider === "none" ? null : new Date(),
  };

  if (existing) {
    const [row] = await db.update(schema.reels).set(values).where(eq(schema.reels.id, existing.id)).returning();
    return row;
  }
  const [row] = await db
    .insert(schema.reels)
    .values(values)
    .onConflictDoUpdate({ target: schema.reels.normalizedUrl, set: values })
    .returning();
  return row;
}
