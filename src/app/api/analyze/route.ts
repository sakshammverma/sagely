import * as z from "zod/v4";
import { generateStructured } from "@/server/ai/client";
import { ANALYZE_SYSTEM } from "@/server/ai/prompts";
import { guardUsage } from "@/server/ai/guard";
import { handle, readJson } from "@/server/http";

export const maxDuration = 120;

const Body = z.object({
  transcript: z.string().min(40).max(120_000),
  title: z.string().max(500).nullish(),
});

const Analysis = z.object({
  mainTopic: z.string(),
  summary: z.string(),
  keyTakeaways: z.array(z.string()),
  insights: z.array(z.string()),
  quotes: z.array(z.string()),
  hooks: z.array(z.string()),
  targetAudience: z.string(),
  tone: z.string(),
  sentiment: z.enum(["positive", "neutral", "negative", "mixed"]),
});

/** Content understanding: topic, takeaways, quotes, hooks, audience, tone. */
export async function POST(req: Request) {
  return handle(async () => {
    const { transcript, title } = await readJson(req, Body);
    await guardUsage(req, "text");
    const analysis = await generateStructured({
      task: "analyze",
      schema: Analysis,
      system: ANALYZE_SYSTEM,
      effort: "low",
      maxTokens: 8000,
      content: `<source_title>${title ?? "(untitled)"}</source_title>\n<transcript>\n${transcript}\n</transcript>\n\nReturn 3–5 key takeaways, 2–4 insights, 2–4 quotes and 3–5 hooks.`,
    });
    return Response.json({ ok: true, analysis });
  });
}
