import { analyzeBrandDNA, AnalyzeRequestSchema } from "@/server/brand/analyze";
import { guardUsage } from "@/server/ai/guard";
import { ApiError, handle, readJson } from "@/server/http";

export const maxDuration = 120;

/** Distils a Brand DNA profile from the user's writing samples. */
export async function POST(req: Request) {
  return handle(async () => {
    const body = await readJson(req, AnalyzeRequestSchema);
    await guardUsage(req, "text");
    const samples = body.samples.map((s) => s.trim()).filter((s) => s.length >= 40);
    if (samples.length < 3) {
      throw new ApiError(
        "invalid_request",
        "Add at least 3 writing samples (40+ characters each) so we can find real patterns in your voice.",
      );
    }
    const dna = await analyzeBrandDNA({ ...body, samples });
    return Response.json({ ok: true, dna });
  });
}
