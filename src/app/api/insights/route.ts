import * as z from "zod/v4";
import { generateStructured } from "@/server/ai/client";
import { guardUsage } from "@/server/ai/guard";
import { ApiError, handle, readJson } from "@/server/http";

/**
 * Optional AI layer over the deterministic Performance Intelligence engine.
 * Receives ONLY aggregated statistics (never raw post text) and turns them
 * into a few specific recommendations, each tied to the stat it relies on.
 */

const MIN_MEASURED = 6;

const Dimension = z.enum(["hook", "topic", "format", "style", "platform", "weekday", "length"]);

const RequestSchema = z.object({
  totals: z.object({
    posts: z.number().int().min(0),
    measuredPosts: z.number().int().min(0),
    avgER: z.number().min(0).max(100),
    totalImpressions: z.number().min(0),
  }),
  groups: z
    .array(
      z.object({
        dimension: Dimension,
        label: z.string().max(80),
        n: z.number().int().min(1),
        avgER: z.number().min(0).max(100),
        avgComments: z.number().min(0),
      }),
    )
    .max(60),
});

const ResponseSchema = z.object({
  recommendations: z.array(
    z.object({
      title: z.string(),
      detail: z.string(),
      basedOn: z.string(),
      confidence: z.enum(["low", "medium", "high"]),
    }),
  ),
});

const SYSTEM = `You are a social media performance analyst for one specific creator.
You receive aggregated statistics about their own published LinkedIn and X posts: engagement rate (ER, %), comments per post, and sample size (n) per group.

Write at most 4 recommendations for what they should try in their next posts.
Rules:
- Every recommendation must rely on specific numbers from the data, and "basedOn" must quote them with sample sizes (e.g. "Personal hooks 5.8% ER, n=4 vs 3.9% overall, n=12").
- Treat groups with n < 3 as anecdotal. Never base a recommendation solely on them.
- These are correlations in a small dataset. Use language like "tends to", "so far", "worth testing". Never claim causation or guarantee results.
- No generic social media advice that would apply to anyone (e.g. "post consistently", "use visuals", "engage with your audience"). If the data doesn't support a specific recommendation, return fewer.
- confidence: "high" only if both compared groups have n ≥ 8 and the difference is large; "medium" if n ≥ 5; otherwise "low".
- Keep each "detail" to 1–2 sentences, written directly to the creator ("you").`;

export async function POST(req: Request) {
  return handle(async () => {
    const body = await readJson(req, RequestSchema);
    await guardUsage(req, "text");
    if (body.totals.measuredPosts < MIN_MEASURED) {
      throw new ApiError(
        "invalid_request",
        `AI recommendations need at least ${MIN_MEASURED} posts with metrics. You have ${body.totals.measuredPosts}.`,
      );
    }

    const result = await generateStructured({
      task: "performance_insights",
      schema: ResponseSchema,
      system: SYSTEM,
      effort: "low",
      maxTokens: 4000,
      content: `<aggregated_stats>\n${JSON.stringify(body, null, 2)}\n</aggregated_stats>`,
    });

    return Response.json({ ok: true, recommendations: result.recommendations.slice(0, 4) });
  });
}
