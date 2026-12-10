import "server-only";
import type { DetectedSource, SourceMetadata } from "@/lib/types";
import { ApiError } from "../http";

/**
 * Public metadata via official oEmbed endpoints only:
 * - YouTube: https://www.youtube.com/oembed (no key required)
 * - Instagram: Meta's instagram_oembed (requires an app access token with
 *   the oEmbed Read feature; skipped when not configured)
 * We never scrape pages or download media.
 */

const TIMEOUT_MS = 8000;

async function fetchJson(url: string): Promise<{ status: number; body: Record<string, unknown> | null }> {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { accept: "application/json" },
    cache: "no-store",
  });
  let body: Record<string, unknown> | null = null;
  try {
    body = (await res.json()) as Record<string, unknown>;
  } catch {
    body = null;
  }
  return { status: res.status, body };
}

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

export async function fetchMetadata(source: DetectedSource): Promise<SourceMetadata> {
  if (source.platform === "youtube") return youtube(source);
  if (source.platform === "instagram") return instagram(source);
  return { title: null, author: null, thumbnailUrl: null, provider: "none" };
}

async function youtube(source: DetectedSource): Promise<SourceMetadata> {
  const url = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(source.normalizedUrl)}`;
  let result: Awaited<ReturnType<typeof fetchJson>>;
  try {
    result = await fetchJson(url);
  } catch {
    throw new ApiError("upstream_error", "We couldn’t reach YouTube just now. Check the link or try again in a moment.");
  }
  if (result.status === 404 || result.status === 400) {
    throw new ApiError("not_found", "That YouTube video doesn’t exist or has been removed.");
  }
  if (result.status === 401 || result.status === 403) {
    throw new ApiError(
      "private_or_restricted",
      "This video is private, age-restricted or has embedding disabled, so its details aren’t publicly available.",
    );
  }
  if (result.status >= 400 || !result.body) {
    throw new ApiError("upstream_error", "YouTube returned an unexpected response. Please try again.");
  }
  return {
    title: str(result.body.title),
    author: str(result.body.author_name),
    thumbnailUrl: source.id ? `https://i.ytimg.com/vi/${source.id}/hqdefault.jpg` : str(result.body.thumbnail_url),
    provider: "youtube-oembed",
  };
}

async function instagram(source: DetectedSource): Promise<SourceMetadata> {
  const token = process.env.META_OEMBED_ACCESS_TOKEN;
  if (!token) return { title: null, author: null, thumbnailUrl: null, provider: "none" };

  const version = process.env.META_GRAPH_VERSION || "v21.0";
  const url = `https://graph.facebook.com/${version}/instagram_oembed?omitscript=true&url=${encodeURIComponent(
    source.normalizedUrl,
  )}&access_token=${encodeURIComponent(token)}`;

  let result: Awaited<ReturnType<typeof fetchJson>>;
  try {
    result = await fetchJson(url);
  } catch {
    throw new ApiError("upstream_error", "We couldn’t reach Instagram just now. Please try again.");
  }
  if (result.status >= 400 || !result.body) {
    // Meta returns 400 for private, deleted or non-embeddable posts alike.
    throw new ApiError(
      "private_or_restricted",
      "Instagram didn’t share details for this Reel. It may be private, from a private account, or removed.",
    );
  }
  return {
    title: str(result.body.title),
    author: str(result.body.author_name),
    thumbnailUrl: str(result.body.thumbnail_url),
    provider: "instagram-oembed",
  };
}
