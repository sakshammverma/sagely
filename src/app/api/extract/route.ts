import * as z from "zod/v4";
import { detectSource, describeSource } from "@/lib/platforms";
import type { ExtractResponse } from "@/lib/types";
import { fetchMetadata } from "@/server/extract/metadata";
import { getTranscript } from "@/server/extract/transcript";
import { ApiError, handle, readJson } from "@/server/http";

const Body = z.object({ url: z.string().min(1).max(2048) });

/** Detect platform → fetch public metadata → try transcript. Never fakes success. */
export async function POST(req: Request) {
  return handle(async () => {
    const { url } = await readJson(req, Body);
    const source = detectSource(url);

    if (!source) throw new ApiError("invalid_url", "That doesn’t look like a valid link. Paste the full URL of the video.");
    if (source.platform === "tiktok") {
      throw new ApiError(
        "unsupported_platform",
        "TikTok links aren’t supported yet. Paste the video’s transcript instead and we’ll take it from there.",
      );
    }
    if (source.platform === "unknown") {
      throw new ApiError(
        "unsupported_platform",
        "We support YouTube videos, YouTube Shorts and Instagram Reels. For anything else, paste the transcript.",
      );
    }
    if (!source.supported || !source.id) {
      throw new ApiError(
        "invalid_url",
        `This ${describeSource(source)} link is missing the video ID. Open the video and copy its link from the share menu.`,
      );
    }

    const [metadata, transcript] = await Promise.all([fetchMetadata(source), getTranscript(source)]);
    const body: ExtractResponse = { ok: true, source, metadata, transcript };
    return Response.json(body);
  });
}
