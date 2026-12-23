import * as z from "zod/v4";
import type { GenerationResult } from "@/lib/types";
import { uid } from "@/lib/utils";
import { generateStructured } from "@/server/ai/client";
import { brandVoiceBlock, performanceBlock } from "@/server/ai/context-blocks";
import { GENERATE_SYSTEM, generationBrief } from "@/server/ai/prompts";
import { BrandContextSchema, PerformanceContextSchema } from "@/server/ai/schemas";
import { guardUsage } from "@/server/ai/guard";
import { handle, readJson } from "@/server/http";

export const maxDuration = 300;

const Settings = z.object({
  platform: z.enum(["linkedin", "x", "both"]),
  style: z.enum(["brand", "professional", "conversational", "storytelling", "educational", "bold", "founder"]),
  objective: z.enum(["engagement", "authority", "leads", "education", "branding"]),
  length: z.enum(["short", "medium", "long"]),
  emoji: z.enum(["none", "minimal", "expressive"]),
  cta: z.enum(["none", "soft", "direct"]),
  includeHashtags: z.boolean(),
  xFormat: z.enum(["single", "thread"]),
  variations: z.number().int().min(1).max(6),
  ownership: z.enum(["mine", "other"]).optional(),
});

const Analysis = z
  .object({
    mainTopic: z.string().max(500),
    summary: z.string().max(3000),
    keyTakeaways: z.array(z.string().max(600)).max(10),
    quotes: z.array(z.string().max(600)).max(10),
  })
  .passthrough();

const Body = z.object({
  transcript: z.string().min(40).max(120_000),
  title: z.string().max(500).nullish(),
  analysis: Analysis.nullish(),
  settings: Settings,
  brand: BrandContextSchema.nullish(),
  performance: PerformanceContextSchema.nullish(),
});

const Output = z.object({
  linkedin: z.array(
    z.object({ angle: z.string(), hook: z.string(), body: z.string(), hashtags: z.array(z.string()) }),
  ),
  x: z.array(z.object({ angle: z.string(), posts: z.array(z.string()) })),
  visual: z
    .object({
      type: z.enum(["quote-card", "infographic", "editorial", "conceptual", "data"]),
      headline: z.string(),
      supportingText: z.string(),
      rationale: z.string(),
    })
    .nullable(),
});

/**
 * Generation pipeline:
 *   source transcript + understanding
 *   + Brand DNA (when "My Brand Voice" is selected)
 *   + performance history (when the user opted in and enough data exists)
 *   → platform-native variations.
 */
export async function POST(req: Request) {
  return handle(async () => {
    const body = await readJson(req, Body);
    await guardUsage(req, "text");
    const brand = body.settings.style === "brand" ? body.brand ?? null : null;
    const performance = body.performance ?? null;

    const parts: string[] = [];
    if (brand) parts.push(brandVoiceBlock(brand));
    if (performance && performance.sampleSize > 0) parts.push(performanceBlock(performance));
    if (body.analysis) {
      parts.push(
        `<understanding>\nTopic: ${body.analysis.mainTopic}\nSummary: ${body.analysis.summary}\nKey takeaways:\n${body.analysis.keyTakeaways
          .map((t) => `- ${t}`)
          .join("\n")}\nQuotable lines:\n${body.analysis.quotes.map((q) => `- ${q}`).join("\n")}\n</understanding>`,
      );
    }
    parts.push(`<transcript>\n${body.transcript}\n</transcript>`);
    parts.push(generationBrief(body.settings, body.title ?? null, Boolean(brand), Boolean(performance)));

    const out = await generateStructured({
      task: "generate",
      schema: Output,
      system: GENERATE_SYSTEM,
      effort: "medium",
      maxTokens: 24000,
      content: parts.join("\n\n"),
    });

    const result: GenerationResult = {
      linkedin: out.linkedin.map((v) => ({
        id: uid("li"),
        angle: v.angle,
        hook: v.hook.trim(),
        body: v.body.trim(),
        hashtags: v.hashtags.map((h) => h.replace(/^#/, "").trim()).filter(Boolean).slice(0, 5),
      })),
      x: out.x.map((v) => ({ id: uid("x"), angle: v.angle, posts: v.posts.map((p) => p.trim()).filter(Boolean) })),
      visual: out.visual,
    };
    return Response.json({ ok: true, result, personalized: { brand: Boolean(brand), performance: Boolean(performance) } });
  });
}
