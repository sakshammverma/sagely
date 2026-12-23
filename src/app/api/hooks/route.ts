import * as z from "zod/v4";
import { generateStructured } from "@/server/ai/client";
import { brandVoiceBlock, performanceBlock } from "@/server/ai/context-blocks";
import { HOOKS_SYSTEM } from "@/server/ai/prompts";
import { BrandContextSchema, PerformanceContextSchema } from "@/server/ai/schemas";
import { guardUsage } from "@/server/ai/guard";
import { handle, readJson } from "@/server/http";

export const maxDuration = 120;

const Body = z.object({
  post: z.string().min(20).max(8000),
  platform: z.enum(["linkedin", "x"]),
  count: z.number().int().min(3).max(10).default(8),
  brand: BrandContextSchema.nullish(),
  performance: PerformanceContextSchema.nullish(),
});

const Output = z.object({
  hooks: z.array(
    z.object({
      text: z.string(),
      category: z.enum(["curiosity", "contrarian", "personal", "question", "number", "story", "other"]),
      why: z.string(),
    }),
  ),
});

/** Viral hook generator: alternative openings for an existing post. */
export async function POST(req: Request) {
  return handle(async () => {
    const body = await readJson(req, Body);
    await guardUsage(req, "text");
    const parts: string[] = [];
    if (body.brand) parts.push(brandVoiceBlock(body.brand));
    if (body.performance) parts.push(performanceBlock(body.performance));
    parts.push(`<post platform="${body.platform}">\n${body.post}\n</post>`);
    parts.push(`Write ${body.count} alternative hooks for this ${body.platform === "x" ? "X post" : "LinkedIn post"}.`);

    const out = await generateStructured({
      task: "hooks",
      schema: Output,
      system: HOOKS_SYSTEM,
      effort: "low",
      maxTokens: 6000,
      content: parts.join("\n\n"),
    });
    return Response.json({ ok: true, hooks: out.hooks.slice(0, body.count) });
  });
}
